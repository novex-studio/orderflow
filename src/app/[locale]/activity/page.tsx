import {getLocale} from "next-intl/server";
import {Prisma} from "@prisma/client";
import {PageHeading} from "@/components/page-heading";
import {getActiveWorkspace} from "@/lib/workspace-access";
import {prisma} from "@/lib/prisma";
import {Link} from "@/i18n/navigation";

type ActivityEventActor = {
  actorMembership: {user: {name: string | null; email: string}} | null;
  payload: Prisma.JsonValue | null;
};

function eventActor(event: ActivityEventActor) {
  const memberName = event.actorMembership?.user.name;
  const memberEmail = event.actorMembership?.user.email;
  if (memberName || memberEmail) return memberName || memberEmail || "System";
  if (event.payload && typeof event.payload === "object" && !Array.isArray(event.payload)) {
    const snapshot = event.payload.actorSnapshot;
    if (snapshot && typeof snapshot === "object" && !Array.isArray(snapshot)) {
      if (typeof snapshot.name === "string" && snapshot.name) return snapshot.name;
      if (typeof snapshot.email === "string" && snapshot.email) return snapshot.email;
    }
  }
  return "System";
}
export default async function ActivityPage({searchParams}:{searchParams:Promise<{page?:string}>}) {
  const [locale,workspace,query]=await Promise.all([getLocale(),getActiveWorkspace("VIEWER"),searchParams]);
  const requestedPage=Number.parseInt(query.page??"1",10);
  const page=Number.isFinite(requestedPage)?Math.min(100,Math.max(1,requestedPage)):1;
  const pageSize=50;
  const fetchLimit=page*pageSize+1;
  const ru=locale==="ru";
  if(!workspace)return <><PageHeading title={ru?"Журнал действий":"Activity log"} subtitle={ru?"История изменений рабочего пространства":"Workspace change history"}/><div className="surface rounded-2xl p-8 text-center text-sm text-zinc-400">{ru?"Войдите и выберите компанию.":"Sign in and select a workspace."} <Link href="/login" className="text-violet-300">{ru?"Войти":"Sign in"}</Link></div></>;
  const [logs,events]=await Promise.all([
    prisma.auditLog.findMany({where:{organizationId:workspace.organization.id},orderBy:{createdAt:"desc"},take:fetchLimit}),
    prisma.orderEvent.findMany({where:{organizationId:workspace.organization.id},include:{order:{select:{orderNumber:true}},actorMembership:{include:{user:{select:{name:true,email:true}}}}},orderBy:{createdAt:"desc"},take:fetchLimit})
  ]);
  const mirroredEvents = new Set(logs.filter(log => log.entityType === "ORDER").map(log => `${log.entityId}:${log.action}`));
  const legacyEvents = events.filter(event => {
    const action = event.type === "ORDER_CREATED" ? "ORDER_CREATED" : event.type === "ORDER_STATUS_CHANGED" ? "ORDER_STATUS_CHANGED" : null;
    return !action || !mirroredEvents.has(`${event.orderId}:${action}`);
  });
  const entries=[...logs.map(log=>({id:log.id,createdAt:log.createdAt,summary:log.summary,actor:log.actorName||log.actorEmail||"System",type:log.action})),...legacyEvents.map(event=>({id:event.id,createdAt:event.createdAt,summary:event.type==="ORDER_CREATED"?(ru?`Создан заказ ${event.order.orderNumber}`:`Created order ${event.order.orderNumber}`):event.type==="ORDER_STATUS_CHANGED"?(ru?`Изменён статус заказа ${event.order.orderNumber}`:`Updated status for order ${event.order.orderNumber}`):event.type,actor:eventActor(event),type:event.type}))].sort((a,b)=>b.createdAt.getTime()-a.createdAt.getTime());
  const hasNext=entries.length>page*pageSize;
  const visibleEntries=entries.slice((page-1)*pageSize,page*pageSize);
  return <><PageHeading title={ru?"Журнал действий":"Activity log"} subtitle={ru?"Последние действия участников и события заказов":"Recent member actions and order events"}/><section className="surface overflow-hidden rounded-2xl">{visibleEntries.length===0?<div className="px-5 py-14 text-center text-sm text-zinc-500">{ru?"Событий пока нет.":"No activity recorded yet."}</div>:<div className="divide-y divide-line">{visibleEntries.map(entry=><div key={entry.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4"><div className="min-w-0"><p className="text-sm text-zinc-200">{entry.summary}</p><p className="mt-1 text-[10px] text-zinc-500">{entry.actor} · {entry.type}</p></div><time className="shrink-0 text-[10px] text-zinc-600">{new Intl.DateTimeFormat(ru?"ru-RU":"en-US",{dateStyle:"medium",timeStyle:"short"}).format(entry.createdAt)}</time></div>)}</div>}
    <div className="flex items-center justify-between border-t border-line px-5 py-3">
      <span className="text-[11px] text-zinc-500">{ru?`Страница ${page}`:`Page ${page}`}</span>
      <div className="flex gap-2">
        {page>1?<Link href={`/activity?page=${page-1}`} className="rounded-lg border border-line px-3 py-2 text-xs text-zinc-300 hover:border-accent/50">{ru?"Назад":"Previous"}</Link>:<span className="rounded-lg border border-line/50 px-3 py-2 text-xs text-zinc-600">{ru?"Назад":"Previous"}</span>}
        {hasNext?<Link href={`/activity?page=${page+1}`} className="rounded-lg border border-line px-3 py-2 text-xs text-zinc-300 hover:border-accent/50">{ru?"Далее":"Next"}</Link>:<span className="rounded-lg border border-line/50 px-3 py-2 text-xs text-zinc-600">{ru?"Далее":"Next"}</span>}
      </div>
    </div>
  </section></>;
}
