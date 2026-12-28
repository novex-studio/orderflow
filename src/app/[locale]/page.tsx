import {getLocale, getTranslations} from "next-intl/server";
import {redirect} from "next/navigation";
import {ShoppingCart, Users, Wallet, CheckCircle2, Package, Plus} from "lucide-react";
import {PageHeading} from "@/components/page-heading";
import {Link} from "@/i18n/navigation";
import {prisma} from "@/lib/prisma";
import {getActiveWorkspace, formatMoney} from "@/lib/workspace-access";
import {getWorkspaceContext} from "@/lib/workspace-context";
import {startOfZonedMonth,dayOfMonthInZone} from "@/lib/date-range";

export default async function DashboardPage() {
  const [t, locale, workspace, workspaceContext] = await Promise.all([getTranslations(), getLocale(), getActiveWorkspace("VIEWER"), getWorkspaceContext()]);
  const ru = locale === "ru";
  if (!workspaceContext?.session) redirect(`/${locale}/register`);
  if (!workspace) return <div><PageHeading eyebrow={t("dashboard.eyebrow")} title={t("dashboard.title")} subtitle={t("dashboard.subtitle")}/><section className="surface rounded-2xl p-8 text-center"><h2 className="text-base font-semibold">{ru ? "Создайте рабочее пространство" : "Create your workspace"}</h2><p className="mt-2 text-sm text-zinc-500">{ru ? "После этого здесь появятся реальные показатели, товары и заказы вашей компании." : "Your real business metrics, products and orders will appear here."}</p><Link href="/workspaces/new" className="mt-5 inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white"><Plus size={15}/>{ru ? "Создать компанию" : "Create workspace"}</Link></section></div>;

  const organizationId = workspace.organization.id;
  const monthStart = startOfZonedMonth(workspace.organization.timezone);
  const [totalOrders, completedOrders, customersCount, completedValue, recentOrders, completedItems] = await Promise.all([
    prisma.order.count({where:{organizationId,createdAt:{gte:monthStart}}}),
    prisma.order.count({where:{organizationId,status:"COMPLETED",completedAt:{gte:monthStart}}}),
    prisma.customer.count({where:{organizationId}}),
    prisma.order.aggregate({where:{organizationId,status:"COMPLETED",completedAt:{gte:monthStart}},_sum:{totalAmount:true}}),
    prisma.order.findMany({where:{organizationId},include:{customer:true},orderBy:{createdAt:"desc"},take:6}),
    prisma.orderItem.findMany({where:{organizationId,order:{status:"COMPLETED",completedAt:{gte:monthStart}}},select:{nameSnapshot:true,lineTotalAmount:true,order:{select:{completedAt:true}}}})
  ]);
  const completionRate = totalOrders ? Math.round(completedOrders / totalOrders * 1000) / 10 : 0;
  const topMap = new Map<string,number>();
  for (const item of completedItems) topMap.set(item.nameSnapshot,(topMap.get(item.nameSnapshot) ?? 0)+item.lineTotalAmount);
  const topProducts = [...topMap.entries()].sort((a,b)=>b[1]-a[1]).slice(0,4);
  const maxProductValue = Math.max(1,...topProducts.map(([,amount])=>amount));
  const weeklyTotals = [0,0,0,0];
  for (const item of completedItems) {
    const week = Math.min(3,Math.floor(((item.order.completedAt ? dayOfMonthInZone(workspace.organization.timezone,item.order.completedAt) : 1)-1)/7));
    weeklyTotals[week] += item.lineTotalAmount;
  }
  const maxWeek = Math.max(1,...weeklyTotals);
  const stats = [
    {key:"revenue",value:formatMoney(completedValue._sum.totalAmount ?? 0,workspace.organization.currency,locale),icon:Wallet},
    {key:"orders",value:String(totalOrders),icon:ShoppingCart},
    {key:"customers",value:String(customersCount),icon:Users},
    {key:"conversion",value:`${completionRate.toFixed(1)}%`,icon:CheckCircle2}
  ];
  const statusLabel = (status:string) => {
    const labels:Record<string,string> = {DRAFT:ru?"Черновик":"Draft",PENDING:ru?"Ожидает":"Pending",CONFIRMED:ru?"Подтверждён":"Confirmed",IN_PROGRESS:ru?"В работе":"In progress",COMPLETED:ru?"Завершён":"Completed",CANCELLED:ru?"Отменён":"Cancelled"};
    return labels[status] ?? status;
  };
  return <div>
    <PageHeading eyebrow={t("dashboard.eyebrow")} title={t("dashboard.title")} subtitle={t("dashboard.subtitle")}/>
    <div className="mb-6 flex items-center justify-between"><p className="text-xs text-zinc-500">{workspace.organization.name} · {ru?"Текущий месяц":"Current month"}</p><span className="rounded-full border border-emerald-500/20 bg-emerald-500/5 px-3 py-1 text-[10px] font-medium text-emerald-300">{ru?"Реальные данные":"Live data"}</span></div>
    <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map(({key,value,icon:Icon}) => <section key={key} className="surface rounded-2xl p-5"><div className="flex items-center justify-between"><span className="text-xs text-zinc-500">{t(`dashboard.${key}`)}</span><span className="rounded-lg bg-white/[.045] p-2 text-zinc-400"><Icon size={16}/></span></div><div className="mt-4"><strong className="text-[27px] font-semibold tracking-[-.04em]">{value}</strong></div><div className="mt-2 text-[10px] text-zinc-600">{key==="revenue"?(ru?"Только завершённые заказы":"Completed orders only"):key==="orders"?(ru?"Создано в этом месяце":"Created this month"):key==="customers"?(ru?"Всего в базе":"All customers"):ru?"Завершено в этом месяце":"Completed this month"}</div></section>)}
    </div>
    <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
      <section className="surface rounded-2xl p-5 md:p-6">
        <div className="mb-6"><h2 className="text-sm font-semibold">{ru?"Стоимость завершённых заказов":"Completed order value"}</h2><p className="mt-1 text-xs text-zinc-500">{ru?"Разбивка по неделям текущего месяца":"Weekly breakdown for the current month"}</p></div>
        <div className="mb-2"><strong className="text-3xl tracking-tight">{formatMoney(completedValue._sum.totalAmount ?? 0,workspace.organization.currency,locale)}</strong></div>
        <div className="flex h-40 items-end gap-3 border-b border-line pb-2">{weeklyTotals.map((amount,i)=><div key={i} className="group relative flex h-full flex-1 items-end"><div title={formatMoney(amount,workspace.organization.currency,locale)} className={`w-full rounded-t-md ${i===weeklyTotals.length-1?"bg-accent":"bg-accent/25"} transition group-hover:bg-accent/70`} style={{height:`${Math.max(3,amount/maxWeek*100)}%`}}/></div>)}</div>
        <div className="mt-3 flex justify-between text-[10px] text-zinc-600">{[1,2,3,4].map(n=><span key={n}>{ru?`Неделя ${n}`:`Week ${n}`}</span>)}</div>
      </section>
      <section className="surface rounded-2xl p-5 md:p-6"><div className="mb-5 flex items-center justify-between"><h2 className="text-sm font-semibold">{t("dashboard.topProducts")}</h2><Package size={16} className="text-zinc-500"/></div>
        {topProducts.length===0?<p className="py-8 text-center text-xs text-zinc-500">{ru?"Завершённых заказов пока нет":"No completed orders yet"}</p>:topProducts.map(([name,amount])=><div key={name} className="mb-5 last:mb-0"><div className="mb-2 flex justify-between gap-3 text-xs"><span className="truncate text-zinc-300">{name}</span><span className="shrink-0 text-zinc-500">{formatMoney(amount,workspace.organization.currency,locale)}</span></div><div className="h-1.5 overflow-hidden rounded-full bg-white/[.06]"><div className="h-full rounded-full bg-accent/80" style={{width:`${amount/maxProductValue*100}%`}}/></div></div>)}
      </section>
    </div>
    <section className="surface mt-5 overflow-hidden rounded-2xl">
      <div className="flex items-center justify-between border-b border-line px-5 py-4 md:px-6"><div><h2 className="text-sm font-semibold">{t("dashboard.recent")}</h2><p className="mt-1 text-[11px] text-zinc-500">{ru?"Последние заказы компании":"Latest orders in this workspace"}</p></div><Link href="/orders" className="text-xs text-accent">{t("common.viewAll")} →</Link></div>
      {recentOrders.length===0?<div className="px-5 py-12 text-center text-sm text-zinc-500">{ru?"Заказов пока нет":"No orders yet"}</div>:<div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-xs"><thead className="text-[10px] uppercase tracking-wider text-zinc-600"><tr>{[ru?"Заказ":"Order",ru?"Клиент":"Customer",ru?"Дата":"Date",ru?"Статус":"Status",ru?"Сумма":"Total"].map(x=><th key={x} className="px-5 py-3 font-medium md:px-6">{x}</th>)}</tr></thead><tbody>{recentOrders.map(order=><tr key={order.id} className="border-t border-line/70"><td className="px-5 py-4 font-medium text-zinc-200 md:px-6">{order.orderNumber}</td><td className="px-5 py-4 text-zinc-300">{order.customer?.name??(ru?"Без клиента":"No customer")}</td><td className="px-5 py-4 text-zinc-500">{new Intl.DateTimeFormat(ru?"ru-RU":"en-US",{dateStyle:"medium"}).format(order.createdAt)}</td><td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-[10px] ${order.status==="COMPLETED"?"bg-emerald-400/10 text-emerald-400":order.status==="IN_PROGRESS"?"bg-accent/10 text-violet-300":order.status==="CANCELLED"?"bg-red-400/10 text-red-300":"bg-amber-400/10 text-amber-300"}`}>{statusLabel(order.status)}</span></td><td className="px-5 py-4 font-medium text-zinc-200">{formatMoney(order.totalAmount,order.currency,locale)}</td></tr>)}</tbody></table></div>}
    </section>
  </div>;
}
