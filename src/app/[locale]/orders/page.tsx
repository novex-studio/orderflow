import {randomUUID} from "node:crypto";
import {Prisma} from "@prisma/client";
import {getLocale,getTranslations} from "next-intl/server";
import {ShoppingBag,Trash2,Plus} from "lucide-react";
import {PageHeading} from "@/components/page-heading";
import {Link} from "@/i18n/navigation";
import {prisma} from "@/lib/prisma";
import {getActiveWorkspace,formatMoney} from "@/lib/workspace-access";
import {updateOrderStatus,deleteOrder} from "@/app/actions/orders";
import {OrderCreateForm} from "@/components/order-create-form";
import {canDeleteOrder,canTransitionOrderStatus} from "@/lib/order-workflow";

type Props={searchParams:Promise<{error?:string;notice?:string;q?:string;status?:string;page?:string}>};
const statusOptions=["DRAFT","PENDING","CONFIRMED","IN_PROGRESS","COMPLETED","CANCELLED"] as const;
function buildOrdersPageUrl(q:string,status:string,page:number){const params=new URLSearchParams();if(q)params.set("q",q);if(status)params.set("status",status);params.set("page",String(page));return `?${params.toString()}`;}

export default async function OrdersPage({searchParams}:Props) {
  const [t,locale,workspace,query]=await Promise.all([getTranslations(),getLocale(),getActiveWorkspace("VIEWER"),searchParams]);
  const ru=locale==="ru",q=query.q?.trim()??"",statusFilter=statusOptions.includes(query.status as (typeof statusOptions)[number])?(query.status??""):"",requestedPage=Math.max(1,Math.min(10000,Number.parseInt(query.page??"1",10)||1));
  if(!workspace) return <><PageHeading title={t("orders.title")} subtitle={t("orders.subtitle")}/><div className="surface rounded-2xl p-8 text-center"><h2 className="font-semibold">{ru?"Сначала создайте компанию":"Create a workspace first"}</h2><Link href="/workspaces/new" className="mt-5 inline-flex rounded-lg bg-accent px-4 py-2 text-sm font-semibold">{ru?"Создать компанию":"Create workspace"}</Link></div></>;
  const orderWhere:Prisma.OrderWhereInput={organizationId:workspace.organization.id,...(statusFilter?{status:statusFilter as (typeof statusOptions)[number]}:{}),...(q?{OR:[{orderNumber:{contains:q,mode:"insensitive"}},{customer:{is:{name:{contains:q,mode:"insensitive"}}}},{items:{some:{nameSnapshot:{contains:q,mode:"insensitive"}}}}]}:{})};
  const totalOrders=await prisma.order.count({where:orderWhere});
  const totalPages=Math.max(1,Math.ceil(totalOrders/50));
  const page=Math.min(requestedPage,totalPages);
  const [orders,products,customers]=await Promise.all([
    prisma.order.findMany({where:orderWhere,include:{customer:true,items:true},orderBy:{createdAt:"desc"},skip:(page-1)*50,take:50}),
    prisma.product.findMany({where:{organizationId:workspace.organization.id,active:true},orderBy:{name:"asc"}}),
    prisma.customer.findMany({where:{organizationId:workspace.organization.id},orderBy:{name:"asc"}})
  ]);
  const canWrite=["OWNER","ADMIN","MANAGER"].includes(workspace.membership.role),canDelete=["OWNER","ADMIN"].includes(workspace.membership.role);
  const errors:Record<string,string>={forbidden:ru?"Недостаточно прав.":"You don't have permission.",invalid:ru?"Проверьте данные заказа.":"Check the order details.",product:ru?"Один из товаров недоступен.":"One of the selected products is unavailable.",customer:ru?"Клиент не найден.":"Customer not found.","duplicate-item":ru?"Один товар добавлен несколько раз. Объедините его в одну позицию.":"A product appears more than once. Combine it into one line.",currency:ru?"Все товары заказа должны быть в одной валюте.":"All items in an order must use the same currency.",transition:ru?"Нельзя изменить статус: этот переход недопустим.":"That status change is not allowed.",notfound:ru?"Заказ не найден.":"Order not found.",conflict:ru?"Заказ уже изменился. Обновите страницу.":"The order changed. Refresh and try again.",protected:ru?"Нельзя удалить заказ, который уже обрабатывается или завершён.":"Orders that are being processed or completed cannot be deleted."};
  const statusLabel=(value:string)=>({DRAFT:ru?"Черновик":"Draft",PENDING:ru?"Ожидает":"Pending",CONFIRMED:ru?"Подтверждён":"Confirmed",IN_PROGRESS:ru?"В работе":"In progress",COMPLETED:ru?"Завершён":"Completed",CANCELLED:ru?"Отменён":"Cancelled"}[value]??value);
  return <>
    <PageHeading title={t("orders.title")} subtitle={t("orders.subtitle")}/>
    {query.notice==="duplicate"&&<p role="status" className="mb-5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-3 text-sm text-emerald-300">{ru?"Этот запрос уже обработан. Повторный заказ не создан.":"This submission was already processed. No duplicate order was created."}</p>}
    {query.error&&<p role="alert" className="mb-5 rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm text-red-300">{errors[query.error]??query.error}</p>}
    <div className="mb-6 flex items-center justify-between"><div><p className="text-sm font-medium">{workspace.organization.name}</p><p className="text-xs text-zinc-500">{totalOrders} {ru?"заказов":"orders"}</p></div><span className="rounded-full border border-line px-3 py-1 text-[10px] uppercase tracking-wider text-zinc-500">{workspace.membership.role}</span></div>
    {canWrite&&<section className="surface mb-6 rounded-2xl p-5 md:p-6"><div className="mb-4 flex items-center gap-2"><Plus size={16} className="text-accent"/><h2 className="text-sm font-semibold">{ru?"Создать заказ":"Create order"}</h2></div>{products.length===0?<p className="text-sm text-zinc-500">{ru?"Сначала добавьте активные товары в каталог.":"Add active products to your catalog first."}</p>:<OrderCreateForm locale={locale} ru={ru} organizationId={workspace.organization.id} idempotencyKey={randomUUID()} products={products} customers={customers}/>}</section>}
    <section className="surface overflow-hidden rounded-2xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4"><h2 className="text-sm font-semibold">{ru?"Все заказы":"All orders"}</h2><form method="get" className="flex flex-wrap gap-2"><input name="q" defaultValue={q} placeholder={ru?"Номер, клиент или товар":"Order, customer or product"} className="w-48 rounded-lg border border-line bg-[#0b0b0e] px-3 py-2 text-xs text-white"/><select name="status" defaultValue={statusFilter} className="rounded-lg border border-line bg-[#0b0b0e] px-2 py-2 text-xs text-white"><option value="">{ru?"Все статусы":"All statuses"}</option>{statusOptions.map(value=><option key={value} value={value}>{statusLabel(value)}</option>)}</select><button className="rounded-lg border border-line px-3 py-2 text-xs text-zinc-300">{ru?"Фильтр":"Filter"}</button></form></div>
      {orders.length===0?<div className="px-5 py-14 text-center"><ShoppingBag className="mx-auto mb-3 text-zinc-600" size={24}/><p className="text-sm text-zinc-400">{ru?"Заказы не найдены":"No matching orders"}</p></div>:<div className="divide-y divide-line">{orders.map(order=><div key={order.id} className="grid gap-3 px-5 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
        <div><div className="flex flex-wrap items-center gap-2"><p className="text-sm font-semibold">{order.orderNumber}</p><span className="rounded-full border border-line px-2 py-0.5 text-[10px] text-zinc-400">{statusLabel(order.status)}</span></div><p className="mt-1 text-xs text-zinc-500">{order.customer?.name??(ru?"Без клиента":"No customer")} · {order.items.map(item=>`${item.nameSnapshot} × ${item.quantity}`).join(", ")}</p><p className="mt-1 text-[10px] text-zinc-600">{new Intl.DateTimeFormat(ru?"ru-RU":"en-US",{dateStyle:"medium",timeStyle:"short"}).format(order.createdAt)}</p></div>
        <div className="flex flex-wrap items-center justify-between gap-3 md:justify-end"><span className="text-sm font-semibold tabular-nums">{formatMoney(order.totalAmount,order.currency,locale)}</span>{canWrite&&<form action={updateOrderStatus} className="flex items-center gap-1.5"><input type="hidden" name="locale" value={locale}/><input type="hidden" name="organizationId" value={workspace.organization.id}/><input type="hidden" name="id" value={order.id}/><select name="status" defaultValue={order.status} aria-label={ru?"Статус заказа":"Order status"} className="max-w-[145px] rounded-lg border border-line bg-[#0b0b0e] px-2 py-2 text-[11px] text-zinc-300">{statusOptions.filter(value=>value===order.status||canTransitionOrderStatus(order.status,value)).map(value=><option key={value} value={value}>{statusLabel(value)}</option>)}</select><button className="rounded-lg border border-line px-2.5 py-2 text-[11px] text-zinc-300">{ru?"Обновить":"Update"}</button></form>}{canDelete&&canDeleteOrder(order.status)&&<form action={deleteOrder}><input type="hidden" name="locale" value={locale}/><input type="hidden" name="organizationId" value={workspace.organization.id}/><input type="hidden" name="id" value={order.id}/><button aria-label={ru?"Удалить заказ":"Delete order"} className="rounded-lg border border-line p-2 text-zinc-500 hover:border-red-500/40 hover:text-red-300"><Trash2 size={14}/></button></form>}</div>
      </div>)}</div>}
      <div className="flex items-center justify-between border-t border-line px-5 py-4 text-xs text-zinc-400"><span>{ru?`Страница ${page} из ${totalPages}`:`Page ${page} of ${totalPages}`}</span><div className="flex gap-2">{page>1&&<a href={buildOrdersPageUrl(q,statusFilter,page-1)} className="rounded-lg border border-line px-3 py-2 hover:text-white">{ru?"Назад":"Previous"}</a>}{page<totalPages&&<a href={buildOrdersPageUrl(q,statusFilter,page+1)} className="rounded-lg border border-line px-3 py-2 hover:text-white">{ru?"Далее":"Next"}</a>}</div></div>
    </section>
  </>;
}
