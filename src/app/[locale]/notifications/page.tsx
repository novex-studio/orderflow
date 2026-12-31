import {getLocale} from "next-intl/server";
import {Bell,Check} from "lucide-react";
import {PageHeading} from "@/components/page-heading";
import {Link} from "@/i18n/navigation";
import {getActiveWorkspace} from "@/lib/workspace-access";
import {prisma} from "@/lib/prisma";
import {markNotificationRead,markAllNotificationsRead} from "@/app/actions/notifications";

export default async function NotificationsPage() {
  const [locale,workspace]=await Promise.all([getLocale(),getActiveWorkspace("VIEWER")]);
  const ru=locale==="ru";
  if(!workspace) return <><PageHeading title={ru?"Уведомления":"Notifications"} subtitle={ru?"События вашей компании":"Workspace activity"}/><div className="surface rounded-2xl p-8 text-center"><p className="text-sm text-zinc-400">{ru?"Сначала войдите и выберите компанию.":"Sign in and select a workspace first."}</p><Link href="/login" className="mt-4 inline-flex rounded-lg bg-accent px-4 py-2 text-sm font-semibold">{ru?"Войти":"Sign in"}</Link></div></>;
  const [notifications,unread]=await Promise.all([
    prisma.notification.findMany({where:{organizationId:workspace.organization.id,recipientMembershipId:workspace.membership.id},orderBy:{createdAt:"desc"},take:50}),
    prisma.notification.count({where:{organizationId:workspace.organization.id,recipientMembershipId:workspace.membership.id,readAt:null}})
  ]);
  return <><PageHeading title={ru?"Уведомления":"Notifications"} subtitle={ru?"Важные события рабочего пространства":"Important workspace events"}/><div className="mb-5 flex flex-wrap items-center justify-between gap-3"><span className="text-xs text-zinc-500">{ru?`Непрочитанных: ${unread}`:`Unread: ${unread}`}</span>{unread>0&&<form action={markAllNotificationsRead}><input type="hidden" name="locale" value={locale}/><input type="hidden" name="organizationId" value={workspace.organization.id}/><button className="rounded-lg border border-line px-3 py-2 text-xs text-zinc-300 transition hover:border-accent/50 hover:text-white">{ru?"Отметить все прочитанными":"Mark all as read"}</button></form>}</div><section className="surface overflow-hidden rounded-2xl">{notifications.length===0?<div className="px-5 py-14 text-center"><Bell className="mx-auto mb-3 text-zinc-600" size={24}/><p className="text-sm text-zinc-400">{ru?"Пока нет уведомлений":"No notifications yet"}</p></div>:<div className="divide-y divide-line">{notifications.map(n=><div key={n.id} className="flex items-start justify-between gap-4 px-5 py-4"><div className="min-w-0"><div className="flex items-center gap-2"><p className="text-sm font-medium text-white">{ru&&n.type==="ORDER_CREATED"?"Новый заказ":n.title}</p>{!n.readAt&&<span className="h-1.5 w-1.5 rounded-full bg-violet-400"/>}</div><p className="mt-1 text-xs text-zinc-400">{n.body}</p><p className="mt-2 text-[10px] text-zinc-600">{new Intl.DateTimeFormat(ru?"ru-RU":"en-US",{dateStyle:"medium",timeStyle:"short"}).format(n.createdAt)}</p></div>{!n.readAt&&<form action={markNotificationRead}><input type="hidden" name="locale" value={locale}/><input type="hidden" name="organizationId" value={workspace.organization.id}/><input type="hidden" name="id" value={n.id}/><button aria-label={ru?"Отметить прочитанным":"Mark as read"} className="shrink-0 rounded-lg border border-line p-2 text-zinc-400 hover:text-white"><Check size={14}/></button></form>}</div>)}</div>}</section></>;
}
