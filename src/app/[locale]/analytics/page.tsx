import {getLocale,getTranslations} from "next-intl/server";
import {ArrowDownToLine,ChartNoAxesCombined,Package,ShoppingBag,Users,Wallet} from "lucide-react";
import {PageHeading} from "@/components/page-heading";
import {Link} from "@/i18n/navigation";
import NextLink from "next/link";
import {prisma} from "@/lib/prisma";
import {startOfZonedDay} from "@/lib/date-range";
import {formatMoney,getActiveWorkspace} from "@/lib/workspace-access";

const DAY=24*60*60*1000;
const statusKeys=["DRAFT","PENDING","CONFIRMED","IN_PROGRESS","COMPLETED","CANCELLED"] as const;

export default async function AnalyticsPage(){
  const [t,locale,workspace]=await Promise.all([getTranslations(),getLocale(),getActiveWorkspace("VIEWER")]);
  const ru=locale==="ru";
  if(!workspace) return <><PageHeading title={ru?"Аналитика":"Analytics"} subtitle={ru?"Показатели и динамика вашей компании":"Business performance and trends"}/><section className="surface rounded-2xl p-8 text-center"><ChartNoAxesCombined className="mx-auto mb-4 text-zinc-500" size={28}/><h2 className="text-base font-semibold">{ru?"Сначала создайте компанию":"Create a workspace first"}</h2><p className="mt-2 text-sm text-zinc-500">{ru?"После подключения появится аналитика реальных заказов.":"Live order analytics will appear after you create a workspace."}</p><Link href="/workspaces/new" className="mt-5 inline-flex rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white">{ru?"Создать компанию":"Create workspace"}</Link></section></>;
  const organizationId=workspace.organization.id;
  const now=new Date();
  const currentStart=startOfZonedDay(workspace.organization.timezone,now,30);
  const previousStart=startOfZonedDay(workspace.organization.timezone,now,60);
  const [currentOrders,previousOrders,currentCompleted,previousCompleted,statusGroups,topProducts,newCustomers]=await Promise.all([
    prisma.order.count({where:{organizationId,createdAt:{gte:currentStart}}}),
    prisma.order.count({where:{organizationId,createdAt:{gte:previousStart,lt:currentStart}}}),
    prisma.order.aggregate({where:{organizationId,status:"COMPLETED",completedAt:{gte:currentStart}},_sum:{totalAmount:true},_count:{_all:true}}),
    prisma.order.aggregate({where:{organizationId,status:"COMPLETED",completedAt:{gte:previousStart,lt:currentStart}},_sum:{totalAmount:true},_count:{_all:true}}),
    prisma.order.groupBy({by:["status"],where:{organizationId,createdAt:{gte:currentStart}},_count:{_all:true}}),
    prisma.orderItem.groupBy({by:["nameSnapshot"],where:{organizationId,order:{organizationId,status:"COMPLETED",completedAt:{gte:currentStart}}},_sum:{lineTotalAmount:true},_count:{_all:true},orderBy:{_sum:{lineTotalAmount:"desc"}},take:6}),
    prisma.customer.count({where:{organizationId,createdAt:{gte:currentStart}}})
  ]);
  const currentValue=currentCompleted._sum.totalAmount??0;
  const previousValue=previousCompleted._sum.totalAmount??0;
  const change=(current:number,previous:number)=>previous===0?(current===0?0:100):Math.round((current-previous)/previous*100);
  const orderChange=change(currentOrders,previousOrders);
  const valueChange=change(currentValue,previousValue);
  const completedCount=currentCompleted._count._all;
  const average=completedCount?Math.round(currentValue/completedCount):0;
  const counts=new Map(statusGroups.map(group=>[group.status,group._count._all]));
  const totalStatus=statusGroups.reduce((sum,group)=>sum+group._count._all,0);
  const labels:Record<string,string>={
    DRAFT:ru?"Черновики":"Drafts",PENDING:ru?"Ожидают":"Pending",CONFIRMED:ru?"Подтверждены":"Confirmed",
    IN_PROGRESS:ru?"В работе":"In progress",COMPLETED:ru?"Завершены":"Completed",CANCELLED:ru?"Отменены":"Cancelled"
  };
  const stats=[
    {label:ru?"Заказы за 30 дней":"Orders · 30 days",value:String(currentOrders),change:orderChange,icon:ShoppingBag},
    {label:ru?"Сумма завершённых":"Completed order value",value:formatMoney(currentValue,workspace.organization.currency,locale),change:valueChange,icon:Wallet},
    {label:ru?"Средний завершённый заказ":"Average completed order",value:formatMoney(average,workspace.organization.currency,locale),change:null,icon:ChartNoAxesCombined},
    {label:ru?"Новые клиенты":"New customers",value:String(newCustomers),change:null,icon:Users}
  ];
  const percent=(value:number)=>totalStatus?Math.round(value/totalStatus*100):0;
  const signed=(value:number)=>`${value>0?"+":""}${value}%`;
  return <div>
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><PageHeading title={t("analytics.title")} subtitle={ru?"Последние 30 дней в сравнении с предыдущими 30 днями":"Last 30 days compared with the previous 30 days"}/><NextLink href="/api/analytics/export" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-line px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-accent/50 hover:text-white"><ArrowDownToLine size={14}/>{ru?"Экспорт CSV":"Export CSV"}</NextLink></div>
    <div className="mb-5 flex items-center justify-between"><span className="text-xs text-zinc-500">{workspace.organization.name}</span><span className="rounded-full border border-line px-3 py-1 text-[10px] text-zinc-500">{ru?"30 ДНЕЙ":"LAST 30 DAYS"}</span></div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{stats.map(({label,value,change:delta,icon:Icon})=><section key={label} className="surface rounded-2xl p-5"><div className="flex items-center justify-between"><span className="text-xs text-zinc-500">{label}</span><span className="rounded-lg bg-white/[.045] p-2 text-zinc-400"><Icon size={16}/></span></div><strong className="mt-4 block break-words text-2xl font-semibold tracking-tight">{value}</strong>{delta!==null&&<p className={`mt-2 text-[11px] ${delta>0?"text-emerald-400":delta<0?"text-red-300":"text-zinc-500"}`}>{signed(delta)} <span className="text-zinc-600">{ru?"к предыдущим 30 дням":"vs previous 30 days"}</span></p>}</section>)}</div>
    <div className="mt-5 grid gap-5 xl:grid-cols-2">
      <section className="surface rounded-2xl p-5 md:p-6"><div className="mb-5 flex items-center justify-between"><div><h2 className="text-sm font-semibold">{ru?"Статусы заказов":"Order statuses"}</h2><p className="mt-1 text-xs text-zinc-500">{ru?"Все заказы за последние 30 дней":"All orders created in the last 30 days"}</p></div><ShoppingBag size={16} className="text-zinc-500"/></div>
        {totalStatus===0?<p className="py-10 text-center text-xs text-zinc-500">{ru?"Заказов за этот период нет":"No orders in this period"}</p>:<div className="space-y-4">{statusKeys.map(status=>{const count=counts.get(status)??0;return <div key={status}><div className="mb-2 flex justify-between text-xs"><span className="text-zinc-300">{labels[status]}</span><span className="tabular-nums text-zinc-500">{count} · {percent(count)}%</span></div><div className="h-2 overflow-hidden rounded-full bg-white/[.06]"><div className={`h-full rounded-full ${status==="COMPLETED"?"bg-emerald-400":status==="CANCELLED"?"bg-red-400":"bg-accent"}`} style={{width:`${percent(count)}%`}}/></div></div>})}</div>}
      </section>
      <section className="surface rounded-2xl p-5 md:p-6"><div className="mb-5 flex items-center justify-between"><div><h2 className="text-sm font-semibold">{ru?"Популярные товары":"Top products"}</h2><p className="mt-1 text-xs text-zinc-500">{ru?"По сумме завершённых заказов":"By value of completed orders · last 30 days"}</p></div><Package size={16} className="text-zinc-500"/></div>
        {topProducts.length===0?<p className="py-10 text-center text-xs text-zinc-500">{ru?"Завершённых заказов пока нет":"No completed orders in this period"}</p>:<div className="space-y-5">{topProducts.map((item,index)=><div key={item.nameSnapshot}><div className="mb-2 flex items-center justify-between gap-3 text-xs"><span className="min-w-0 truncate text-zinc-300"><span className="mr-2 text-zinc-600">{String(index+1).padStart(2,"0")}</span>{item.nameSnapshot}</span><span className="shrink-0 text-zinc-400">{formatMoney(item._sum.lineTotalAmount??0,workspace.organization.currency,locale)}</span></div><div className="h-1.5 overflow-hidden rounded-full bg-white/[.06]"><div className="h-full rounded-full bg-accent/80" style={{width:`${Math.max(3,(item._sum.lineTotalAmount??0)/(topProducts[0]._sum.lineTotalAmount??1)*100)}%`}}/></div></div>)}</div>}
      </section>
    </div>
    <section className="surface mt-5 rounded-2xl p-5 md:p-6"><div className="mb-4 flex items-center justify-between"><div><h2 className="text-sm font-semibold">{ru?"Сравнение периодов":"Period comparison"}</h2><p className="mt-1 text-xs text-zinc-500">{ru?"Завершённые заказы, без отменённых":"Completed orders only; cancelled orders excluded"}</p></div></div><div className="grid gap-4 sm:grid-cols-2"><div className="rounded-xl border border-line p-4"><p className="text-[11px] text-zinc-500">{ru?"Последние 30 дней":"Last 30 days"}</p><strong className="mt-2 block text-xl">{formatMoney(currentValue,workspace.organization.currency,locale)}</strong><p className="mt-1 text-xs text-zinc-500">{completedCount} {ru?"заказов":"orders"}</p></div><div className="rounded-xl border border-line p-4"><p className="text-[11px] text-zinc-500">{ru?"Предыдущие 30 дней":"Previous 30 days"}</p><strong className="mt-2 block text-xl">{formatMoney(previousValue,workspace.organization.currency,locale)}</strong><p className="mt-1 text-xs text-zinc-500">{previousCompleted._count._all} {ru?"заказов":"orders"}</p></div></div></section>
  </div>;
}
