"use server";

import {randomUUID} from "node:crypto";
import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import {z} from "zod";
import {OrderStatus, Prisma} from "@prisma/client";
import {prisma} from "@/lib/prisma";
import {getWorkspaceForOrganization, getLocaleValue} from "@/lib/workspace-access";
import {canTransitionOrderStatus} from "@/lib/order-workflow";
import {MAX_MINOR_UNITS} from "@/lib/money";
import {writeAuditLogInTransaction} from "@/lib/audit";

const orderSchema = z.object({
  items: z.array(z.object({productId:z.string().min(1),quantity:z.coerce.number().int().min(1).max(10000)})).min(1).max(30),
  customerId: z.string().optional(),
  note: z.string().trim().max(1000).optional()
});
const statuses = ["DRAFT", "PENDING", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED"] as const;

function back(locale: string, error?: string): never { redirect(`/${locale}/orders${error ? `?error=${error}` : ""}`); }

async function notifyStaffInTelegram(input: {organizationId: string; orderNumber: string; items: Array<{nameSnapshot: string; quantity: number}>; totalAmount: number; currency: string}) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return;
  try {
    const recipients = await prisma.membership.findMany({
      where: {organizationId: input.organizationId, role: {in: ["OWNER", "ADMIN", "MANAGER"]}},
      select: {id: true}
    });
    if (!recipients.length) return;
    const chats = await prisma.telegramIdentity.findMany({
      where: {
        organizationId: input.organizationId,
        membershipId: {in: recipients.map(member => member.id)},
        chatId: {not: null}
      },
      select: {chatId: true}
    });
    const uniqueChatIds = [...new Set(chats.map(chat => chat.chatId).filter((id): id is string => Boolean(id)))];
    if (!uniqueChatIds.length) return;
    const total = new Intl.NumberFormat("ru-RU", {style: "currency", currency: input.currency}).format(input.totalAmount / 100);
    const lines = input.items.map(item => `${item.nameSnapshot} × ${item.quantity}`).join("\\n");
    const message = `Новый заказ ${input.orderNumber}\\n${lines}\\nИтого: ${total}`;
    const results = await Promise.allSettled(uniqueChatIds.map(chatId => fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: {"content-type": "application/json"},
      body: JSON.stringify({chat_id: chatId, text: message, disable_web_page_preview: true}),
      cache: "no-store",
      signal: AbortSignal.timeout(10000)
    }).then(async response => {
      const result = await response.json().catch(() => null) as {ok?: boolean; description?: string} | null;
      if (!response.ok || !result?.ok) throw new Error(result?.description ?? `Telegram HTTP ${response.status}`);
    })));
    for (const result of results) {
      if (result.status === "rejected") console.error("[telegram-order-notification] Delivery failed", {error: result.reason instanceof Error ? result.reason.message : "UNKNOWN_ERROR"});
    }
  } catch (error) {
    console.error("[telegram-order-notification] Failed", {error: error instanceof Error ? error.message : "UNKNOWN_ERROR"});
  }
}


export async function createOrder(formData: FormData) {
  const locale=getLocaleValue(formData.get("locale"));
  const workspace=await getWorkspaceForOrganization(String(formData.get("organizationId") ?? ""), "MANAGER");
  if(!workspace) back(locale,"forbidden");
  let rawItems:unknown;
  try { rawItems=JSON.parse(String(formData.get("items")??"[]")); } catch { back(locale,"invalid"); }
  const parsed=orderSchema.safeParse({items:rawItems,customerId:formData.get("customerId")||undefined,note:formData.get("note")||undefined});
  if(!parsed.success) back(locale,"invalid");
  const organizationId=workspace.organization.id;
  const idempotencyKey = String(formData.get("idempotencyKey") ?? "");
  if (!z.string().uuid().safeParse(idempotencyKey).success) back(locale,"invalid");
  const productIds=parsed.data.items.map(item=>item.productId);
  if(new Set(productIds).size!==productIds.length) back(locale,"duplicate-item");
  const products=await prisma.product.findMany({where:{id:{in:productIds},organizationId,active:true}});
  if(products.length!==productIds.length) back(locale,"product");
  const productById=new Map(products.map(product=>[product.id,product]));
  const currency=products[0]?.currency;
  if(!currency||products.some(product=>product.currency!==currency)) back(locale,"currency");
  let customerId:string|null=null;
  if(parsed.data.customerId) {
    const customer=await prisma.customer.findFirst({where:{id:parsed.data.customerId,organizationId},select:{id:true}});
    if(!customer) back(locale,"customer");
    customerId=customer.id;
  }
  const items=parsed.data.items.map(item=>{
    const product=productById.get(item.productId)!;
    const lineTotalAmount=product.priceAmount*item.quantity;
    if(!Number.isSafeInteger(lineTotalAmount)||lineTotalAmount>MAX_MINOR_UNITS) back(locale,"invalid");
    return {productId:product.id,nameSnapshot:product.name,skuSnapshot:product.sku,unitPriceAmount:product.priceAmount,quantity:item.quantity,lineTotalAmount};
  });
  const totalAmount=items.reduce((sum,item)=>sum+item.lineTotalAmount,0);
  if(!Number.isSafeInteger(totalAmount)||totalAmount>MAX_MINOR_UNITS) back(locale,"invalid");
  const orderNumber=`ORD-${randomUUID().replaceAll("-", "").toUpperCase()}`;
  const creationResult = await prisma.$transaction(async tx=>{
    const lockKey = `order:${organizationId}:${workspace.session.user.id}:${idempotencyKey}`;
    await tx.$queryRaw(Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))::text AS locked`);
    const previous = await tx.orderEvent.findFirst({
      where: {organizationId, actorMembershipId: workspace.membership.id, type: "ORDER_CREATED", payload: {path: ["idempotencyKey"], equals: idempotencyKey}},
      select: {order: {select: {orderNumber: true}}}
    });
    if (previous) return "duplicate" as const;
    const order=await tx.order.create({data:{organizationId,customerId,orderNumber,status:"PENDING",currency,subtotalAmount:totalAmount,totalAmount,note:parsed.data.note||null,items:{create:items}}});
    await tx.orderEvent.create({data:{organizationId,orderId:order.id,actorMembershipId:workspace.membership.id,type:"ORDER_CREATED",payload:{orderNumber,itemCount:items.length,idempotencyKey} as Prisma.InputJsonValue}});
    await writeAuditLogInTransaction(tx,{organizationId,actor:{id:workspace.session.user.id,name:workspace.session.user.name,email:workspace.session.user.email},action:"ORDER_CREATED",entityType:"ORDER",entityId:order.id,summary:`Created order ${orderNumber}`,metadata:{orderNumber,itemCount:items.length,totalAmount,currency}});
    const recipients=await tx.membership.findMany({where:{organizationId,role:{in:["OWNER","ADMIN","MANAGER"]}},select:{id:true}});
    if(recipients.length) await tx.notification.createMany({data:recipients.map(recipient=>({organizationId,recipientMembershipId:recipient.id,type:"ORDER_CREATED",title:"New order",body:`${orderNumber} · ${items.length} item(s) · ${currency}`}))});
    return "created" as const;
  });
  if (creationResult === "duplicate") redirect(`/${locale}/orders?notice=duplicate`);
  await notifyStaffInTelegram({organizationId, orderNumber, items, totalAmount, currency});
  revalidatePath(`/${locale}/orders`); revalidatePath(`/${locale}`); back(locale);
}

export async function updateOrderStatus(formData:FormData) {
  const locale=getLocaleValue(formData.get("locale"));
  const workspace=await getWorkspaceForOrganization(String(formData.get("organizationId") ?? ""), "MANAGER");
  if(!workspace) back(locale,"forbidden");
  const id=String(formData.get("id")??""),statusValue=String(formData.get("status")??"");
  if(!id||!statuses.includes(statusValue as (typeof statuses)[number])) back(locale,"invalid");
  const status=statusValue as OrderStatus;
  const result = await prisma.$transaction(async tx=>{
    const current=await tx.order.findFirst({where:{id,organizationId:workspace.organization.id},select:{status:true}});
    if(!current) return "notfound" as const;
    if (!canTransitionOrderStatus(current.status, status)) return "transition" as const;
    const updated = await tx.order.updateMany({
      where: {id, organizationId: workspace.organization.id, status: current.status},
      data: {status, ...(status === "COMPLETED" ? {completedAt: new Date()} : {})}
    });
    if (updated.count !== 1) return "conflict" as const;
    await tx.orderEvent.create({data:{organizationId:workspace.organization.id,orderId:id,actorMembershipId:workspace.membership.id,type:"ORDER_STATUS_CHANGED",payload:{from:current.status,to:status} as Prisma.InputJsonValue}});
    await writeAuditLogInTransaction(tx,{organizationId:workspace.organization.id,actor:{id:workspace.session.user.id,name:workspace.session.user.name,email:workspace.session.user.email},action:"ORDER_STATUS_CHANGED",entityType:"ORDER",entityId:id,summary:`Changed order ${id} status from ${current.status} to ${status}`,metadata:{from:current.status,to:status}});
    return "updated" as const;
  });
  if (result !== "updated") back(locale, result);
  revalidatePath(`/${locale}/orders`); revalidatePath(`/${locale}`); back(locale);
}

export async function deleteOrder(formData:FormData) {
  const locale=getLocaleValue(formData.get("locale"));
  const workspace=await getWorkspaceForOrganization(String(formData.get("organizationId") ?? ""), "ADMIN");
  if(!workspace) back(locale,"forbidden");
  const id=String(formData.get("id")??"");
  if(!id) back(locale,"invalid");
  const deleted = await prisma.$transaction(async tx => {
    const order = await tx.order.findFirst({
      where: {id, organizationId: workspace.organization.id},
      select: {orderNumber: true, totalAmount: true, currency: true, status: true}
    });
    if (!order) return "notfound" as const;
    if (order.status !== "DRAFT" && order.status !== "CANCELLED") return "protected" as const;
    const result = await tx.order.deleteMany({where: {id, organizationId: workspace.organization.id}});
    if (result.count !== 1) return "conflict" as const;
    await tx.auditLog.create({data: {
      organizationId: workspace.organization.id,
      actorUserId: workspace.session.user.id,
      actorName: workspace.session.user.name,
      actorEmail: workspace.session.user.email,
      action: "ORDER_DELETED",
      entityType: "ORDER",
      entityId: id,
      summary: `Deleted order ${order.orderNumber}`,
      metadata: {orderNumber: order.orderNumber, totalAmount: order.totalAmount, currency: order.currency}
    }});
    return "deleted" as const;
  });
  if (deleted !== "deleted") back(locale, deleted);
  revalidatePath(`/${locale}/orders`); revalidatePath(`/${locale}`); back(locale);
}
