import {getTranslations} from "next-intl/server";
import {ArrowUpRight, ArrowDownRight, ShoppingCart, Users, Wallet, CheckCircle2, MoreHorizontal, Package} from "lucide-react";
import {PageHeading} from "@/components/page-heading";

const stats = [
  {key:"revenue",value:"$24,680",change:"+12.8%",up:true,icon:Wallet},
  {key:"orders",value:"384",change:"+8.2%",up:true,icon:ShoppingCart},
  {key:"customers",value:"1,248",change:"+5.4%",up:true,icon:Users},
  {key:"conversion",value:"92.4%",change:"−1.2%",up:false,icon:CheckCircle2},
];
const orders = [
  {id:"#OF-2048",name:"Olivia Rhye",date:"Today, 10:42 AM",status:"completed",amount:"$248.00",initials:"OR"},
  {id:"#OF-2047",name:"Phoenix Baker",date:"Today, 09:18 AM",status:"processing",amount:"$1,240.00",initials:"PB"},
  {id:"#OF-2046",name:"Lana Steiner",date:"Yesterday, 4:32 PM",status:"pending",amount:"$86.50",initials:"LS"},
  {id:"#OF-2045",name:"Demi Wilkinson",date:"Yesterday, 1:05 PM",status:"completed",amount:"$420.00",initials:"DW"},
];
const bars = [34,48,42,65,52,76,61,83,58,72,91,68];

export default async function DashboardPage() {
  const t = await getTranslations();
  return <div>
    <PageHeading eyebrow={t("dashboard.eyebrow")} title={t("dashboard.title")} subtitle={t("dashboard.subtitle")}/>
    <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map(({key,value,change,up,icon:Icon}) => <section key={key} className="surface rounded-2xl p-5">
        <div className="flex items-center justify-between"><span className="text-xs text-zinc-500">{t(`dashboard.${key}`)}</span><span className="rounded-lg bg-white/[.045] p-2 text-zinc-400"><Icon size={16}/></span></div>
        <div className="mt-4 flex items-end justify-between"><strong className="text-[27px] font-semibold tracking-[-.04em]">{value}</strong><span className={`mb-1 flex items-center gap-1 text-[11px] ${up?"text-emerald-400":"text-amber-400"}`}>{up?<ArrowUpRight size={13}/>:<ArrowDownRight size={13}/ >}{change}</span></div>
        <div className="mt-2 text-[10px] text-zinc-600">{t("common.thisMonth")} · sample metric</div>
      </section>)}
    </div>
    <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
      <section className="surface rounded-2xl p-5 md:p-6">
        <div className="mb-6 flex items-start justify-between"><div><h2 className="text-sm font-semibold">{t("dashboard.revenue")}</h2><p className="mt-1 text-xs text-zinc-500">{t("common.thisMonth")} · illustrative trend</p></div><button className="rounded-lg border border-line p-2 text-zinc-500"><MoreHorizontal size={16}/></button></div>
        <div className="mb-2 flex items-end gap-3"><strong className="text-3xl tracking-tight">$24,680</strong><span className="mb-1 text-xs text-emerald-400">+12.8%</span></div>
        <div className="flex h-40 items-end gap-2 border-b border-line pb-2">
          {bars.map((v,i)=><div key={i} className="group relative flex h-full flex-1 items-end"><div className={`w-full rounded-t-md ${i===10?"bg-accent":"bg-accent/25"} transition group-hover:bg-accent/70`} style={{height:`${v}%`}}/></div>)}
        </div>
        <div className="mt-3 flex justify-between text-[10px] text-zinc-600"><span>01 Dec</span><span>08 Dec</span><span>15 Dec</span><span>22 Dec</span><span>Today</span></div>
      </section>
      <section className="surface rounded-2xl p-5 md:p-6">
        <div className="mb-5 flex items-center justify-between"><h2 className="text-sm font-semibold">{t("dashboard.topProducts")}</h2><Package size={16} className="text-zinc-500"/></div>
        {[["Studio Headphones","$8,420","82%"],["Minimal Desk Lamp","$5,240","61%"],["Everyday Backpack","$3,180","43%"],["Ceramic Bottle","$2,460","29%"]].map(([name,amount,width],i)=><div key={name} className="mb-5 last:mb-0"><div className="mb-2 flex justify-between gap-3 text-xs"><span className="text-zinc-300">{name}</span><span className="text-zinc-500">{amount}</span></div><div className="h-1.5 overflow-hidden rounded-full bg-white/[.06]"><div className="h-full rounded-full bg-accent/80" style={{width}}/></div></div>)}
      </section>
    </div>
    <section className="surface mt-5 overflow-hidden rounded-2xl">
      <div className="flex items-center justify-between border-b border-line px-5 py-4 md:px-6"><div><h2 className="text-sm font-semibold">{t("dashboard.recent")}</h2><p className="mt-1 text-[11px] text-zinc-500">Latest activity across your workspace</p></div><span className="text-xs text-accent">{t("common.viewAll")} →</span></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-xs"><thead className="text-[10px] uppercase tracking-wider text-zinc-600"><tr>{["Order","Customer","Date","Status","Total"].map(x=><th key={x} className="px-5 py-3 font-medium md:px-6">{x}</th>)}</tr></thead><tbody>{orders.map(o=><tr key={o.id} className="border-t border-line/70"><td className="px-5 py-4 font-medium text-zinc-200 md:px-6">{o.id}</td><td className="px-5 py-4"><span className="flex items-center gap-2.5"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/[.07] text-[9px] text-zinc-300">{o.initials}</span>{o.name}</span></td><td className="px-5 py-4 text-zinc-500">{o.date}</td><td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-[10px] ${o.status==="completed"?"bg-emerald-400/10 text-emerald-400":o.status==="processing"?"bg-accent/10 text-violet-300":"bg-amber-400/10 text-amber-300"}`}>{t(`status.${o.status}`)}</span></td><td className="px-5 py-4 font-medium text-zinc-200">{o.amount}</td></tr>)}</tbody></table></div>
    </section>
  </div>;
}
