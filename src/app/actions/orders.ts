"use server";

import {randomUUID} from "node:crypto";
import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import {z} from "zod";
import {OrderStatus, Prisma} from "@prisma/client";
import {prisma} from "@/lib/prisma";
import {getActiveWorkspace, getLocaleValue} from "@/lib/workspace-access";

const orderSchema = z.object({
  productId: z.string().min(1),
  customerId: z.string().optional(),
  quantity: z.coerce.number().int().min(1).max(10000),
  note: z.string().trim().max(1000).optional()
});
const statuses = ["DRAFT", "PENDING", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED"] as const;

function back(locale: string, error?: string): never {
  redirect(`/${locale}/orders${error ? `?error=${error}` : ""}`);
}

export async function createOrder(formData: FormData) {
  const locale = getLocaleValue(formData.get("locale"));
  const workspace = await getActiveWorkspace("MANAGER");
  if (!workspace) back(locale, "forbidden");
  const parsed = orderSchema.safeParse({
    productId: formData.get("productId"),
    customerId: formData.get("customerId") || undefined,
    quantity: formData.get("quantity"),
    note: formData.get("note") || undefined
  });
  if (!parsed.success) back(locale, "invalid");

  const organizationId = workspace.organization.id;
  const product = await prisma.product.findFirst({
    where: {id: parsed.data.productId, organizationId, active: true}
  });
  if (!product) back(locale, "product");
  let customerId: string | null = null;
  if (parsed.data.customerId) {
    const customer = await prisma.customer.findFirst({
      where: {id: parsed.data.customerId, organizationId},
      select: {id: true}
    });
    if (!customer) back(locale, "customer");
    customerId = customer.id;
  }

  const totalAmount = product.priceAmount * parsed.data.quantity;
  if (!Number.isSafeInteger(totalAmount)) back(locale, "invalid");
  const orderNumber = `ORD-${randomUUID().slice(0, 8).toUpperCase()}`;
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.create({
      data: {
        organizationId,
        customerId,
        orderNumber,
        status: "PENDING",
        currency: product.currency,
        subtotalAmount: totalAmount,
        totalAmount,
        note: parsed.data.note || null,
        items: {
          create: [{
            organizationId,
            productId: product.id,
            nameSnapshot: product.name,
            skuSnapshot: product.sku,
            unitPriceAmount: product.priceAmount,
            quantity: parsed.data.quantity,
            lineTotalAmount: totalAmount
          }]
        }
      }
    });
    await tx.orderEvent.create({
      data: {
        organizationId,
        orderId: order.id,
        actorMembershipId: workspace.membership.id,
        type: "ORDER_CREATED",
        payload: {orderNumber} as Prisma.InputJsonValue
      }
    });
  });
  revalidatePath(`/${locale}/orders`);
  revalidatePath(`/${locale}`);
  back(locale);
}

export async function updateOrderStatus(formData: FormData) {
  const locale = getLocaleValue(formData.get("locale"));
  const workspace = await getActiveWorkspace("MANAGER");
  if (!workspace) back(locale, "forbidden");
  const id = String(formData.get("id") ?? "");
  const statusValue = String(formData.get("status") ?? "");
  if (!id || !statuses.includes(statusValue as (typeof statuses)[number])) back(locale, "invalid");
  const status = statusValue as OrderStatus;
  await prisma.$transaction(async (tx) => {
    const current = await tx.order.findFirst({
      where: {id, organizationId: workspace.organization.id},
      select: {status: true}
    });
    if (!current) return;
    await tx.order.updateMany({
      where: {id, organizationId: workspace.organization.id},
      data: {status}
    });
    await tx.orderEvent.create({
      data: {
        organizationId: workspace.organization.id,
        orderId: id,
        actorMembershipId: workspace.membership.id,
        type: "ORDER_STATUS_CHANGED",
        payload: {from: current.status, to: status} as Prisma.InputJsonValue
      }
    });
  });
  revalidatePath(`/${locale}/orders`);
  revalidatePath(`/${locale}`);
  back(locale);
}

export async function deleteOrder(formData: FormData) {
  const locale = getLocaleValue(formData.get("locale"));
  const workspace = await getActiveWorkspace("ADMIN");
  if (!workspace) back(locale, "forbidden");
  const id = String(formData.get("id") ?? "");
  if (!id) back(locale, "invalid");
  await prisma.order.deleteMany({where: {id, organizationId: workspace.organization.id}});
  revalidatePath(`/${locale}/orders`);
  revalidatePath(`/${locale}`);
  back(locale);
}
