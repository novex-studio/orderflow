import {getLocale, getTranslations} from "next-intl/server";
import {ShoppingBag, Plus, Trash2} from "lucide-react";
import {PageHeading} from "@/components/page-heading";
import {Link} from "@/i18n/navigation";
import {prisma} from "@/lib/prisma";
import {getActiveWorkspace, formatMoney} from "@/lib/workspace-access";
import {createOrder, updateOrderStatus, deleteOrder} from "@/app/actions/orders";

type Props={searchParams:Promise<{error?:string}>};
const statusOptions=["DRAFT","PENDING","CONFIRMED","IN_PROGRESS","COMPLETED","CANCELLED"] as const;

export default async function OrdersPage({searchParams}:Props){
  const [t,locale,workspace,query]=await Promise.all([getTranslations(),getLocale(),getActiveWorkspace("VIEWER"),searchParams]);
  const ru=locale==="ru";
  if(!workspace)return <><PageHeading title={t("orders.title")} subtitle={t("orders.subtitle")}/><div className="surface rounded-2xl p-8 text-center"><h2 className="font-semibold">{ru?"Сначала создайте компанию":"Create a workspace first"}</h2><Link href="/workspaces/new" className="mt-5 inline-flex rounded-lg bg-accent px-4 py-2 text-sm font-semibold">{ru?"Создать компанию":"Create workspace"}</Link></div></>;
  const [orders,products,customers]=await Promise.all([
    prisma.order.findMany({where:{organizationId:workspace.organization.id},include:{customer:true,items:true},orderBy:{createdAt:"desc"},take:100}),
    prisma.product.findMany({where:{organizationId:workspace.organization.id,active:true},orderBy:{name:"asc"}}),
    prisma.customer.findMany({where:{organizationId:workspace.organization.id},orderBy:{name:"asc"}})
  ]);
  const canWrite=["OWNER","ADMIN","MANAGER"].includes(workspace.membership.role);
  const canDelete=["OWNER","ADMIN"].includes(workspace.membership.role);
  const errors:Record<string,string>={forbidden:ru?"Недостаточно прав.":"You don't have permission.",invalid:ru?"Проверьте данные заказа.":"Check the order details.",product:ru?"Товар недоступен.":"The selected product is unavailable.",customer:ru?"Клиент не найден.":"Customer not found."};
  const statusLabel=(status:string)=>{const map:Record<string,string>={DRAFT:ru?"Черновик":"Draft",PENDING:ru?"Ожидает":"Pending",CONFIRMED:ru?"Подтверждён":"Confirmed",IN_PROGRESS:ru?"В работе":"In progress",COMPLETED:ru?"Завершён":"Completed",CANCELLED:ru?"Отменён":"Cancelled"};return map[status]??status;};
  return <>
    <PageHeading title={t("orders.title")} subtitle={t("orders.subtitle")}/>
    {query.error&&<p role="alert" className="mb-5 rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm text-red-300">{errors[query.error]??query.error}</p>}
    <div className="mb-6 flex items-center justify-between"><div><p className="text-sm font-medium">{workspace.organization.name}</p><p className="text-xs text-zinc-500">{orders.length} {ru?"последних заказов":"recent orders"}</p></div><span className="rounded-full border border-line px-3 py-1 text-[10px] uppercase tracking-wider text-zinc-500">{workspace.membership.role}</span></div>
    {canWrite&&<section className="surface mb-6 rounded-2xl p-5 md:p-6"><div className="mb-4 flex items-center gap-2"><Plus size={16} className="text-accent"/><h2 className="text-sm font-semibold">{ru?"Создать заказ":"Create order"}</h2></div>
      {products.length===0?<p className="text-sm text-zinc-500">{ru?"Сначала добавьте активный товар в каталог.":"Add an active product to your catalog first."}</p>:<form action={createOrder} className="grid gap-3 md:grid-cols-2">
        <input type="hidden" name="locale" value={locale}/>
        <label className="text-xs text-zinc-400">{ru?"Товар":"Product"}<select name="productId" required className="mt-1.5 w-full rounded-lg border border-line bg-[#0b0b0e] px-3 py-2.5 text-sm text-white">{products.map(p=><option key={p.id} value={p.id}>{p.name} · {formatMoney(p.priceAmount,p.currency,locale)}</option>)}</select></label>
        <label className="text-xs text-zinc-400">{ru?"Клиент":"Customer"}<select name="customerId" className="mt-1.5 w-full rounded-lg border border-line bg-[#0b0b0e] px-3 py-2.5 text-sm text-white"><option value="">{ru?"Без клиента":"No customer"}</option>{customers.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="text-xs text-zinc-400">{ru?"Количество":"Quantity"}<input name="quantity" type="number" min="1" max="10000" defaultValue="1" required className="mt-1.5 w-full rounded-lg border border-line bg-[#0b0b0e] px-3 py-2.5 text-sm text-white"/></label>
        <label className="text-xs text-zinc-400">{ru?"Комментарий":"Note"}<input name="note" maxLength={1000} className="mt-1.5 w-full rounded-lg border border-line bg-[#0b0b0e] px-3 py-2.5 text-sm text-white"/></label>
        <div className="md:col-span-2 flex justify-end"><button className="rounded-lg bg-accent px-4 py-2.5 text-xs font-semibold text-white">{ru?"Создать заказ":"Create order"}</button></div>
      </form>}
    </section>}
    <section className="surface overflow-hidden rounded-2xl"><div className="border-b border-line px-5 py-4"><h2 className="text-sm font-semibold">{ru?"Все заказы":"All orders"}</h2></div>
      {orders.length===0?<div className="px-5 py-14 text-center"><ShoppingBag className="mx-auto mb-3 text-zinc-600" size={24}/><p className="text-sm text-zinc-400">{ru?"Заказов пока нет":"No orders yet"}</p></div>:
      <div className="divide-y divide-line">{orders.map(order=><div key={order.id} className="grid gap-3 px-5 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
        <div><div className="flex flex-wrap items-center gap-2"><p className="text-sm font-semibold">{order.orderNumber}</p><span className="rounded-full border border-line px-2 py-0.5 text-[10px] text-zinc-400">{statusLabel(order.status)}</span></div><p className="mt-1 text-xs text-zinc-500">{order.customer?.name??(ru?"Без клиента":"No customer")} · {order.items.map(i=>`${i.nameSnapshot} × ${i.quantity}`).join(", ")}</p><p className="mt-1 text-[10px] text-zinc-600">{new Intl.DateTimeFormat(ru?"ru-RU":"en-US",{dateStyle:"medium",timeStyle:"short"}).format(order.createdAt)}</p></div>
        <div className="flex flex-wrap items-center justify-between gap-3 md:justify-end"><span className="text-sm font-semibold tabular-nums">{formatMoney(order.totalAmount,order.currency,locale)}</span>{canWrite&&<form action={updateOrderStatus} className="flex items-center gap-1.5"><input type="hidden" name="locale" value={locale}/><input type="hidden" name="id" value={order.id}/><select name="status" defaultValue={order.status} aria-label={ru?"Статус заказа":"Order status"} className="max-w-[145px] rounded-lg border border-line bg-[#0b0b0e] px-2 py-2 text-[11px] text-zinc-300">{statusOptions.map(s=><option key={s} value={s}>{statusLabel(s)}</option>)}</select><button className="rounded-lg border border-line px-2.5 py-2 text-[11px] text-zinc-300 hover:border-accent">{ru?"Обновить":"Update"}</button></form>}{canDelete&&<form action={deleteOrder}><input type="hidden" name="locale" value={locale}/><input type="hidden" name="id" value={order.id}/><button aria-label={ru?"Удалить заказ":"Delete order"} className="rounded-lg border border-line p-2 text-zinc-500 hover:border-red-500/40 hover:text-red-300"><Trash2 size={14}/></button></form>}</div>
      </div>)}</div>}
    </section>
  </>;
}
