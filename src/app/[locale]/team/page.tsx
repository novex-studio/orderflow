import {getLocale} from "next-intl/server";
import {PageHeading} from "@/components/page-heading";
import {TeamManager} from "@/components/team-manager";
import {TelegramStaffLink} from "@/components/telegram-staff-link";
import {getActiveWorkspace} from "@/lib/workspace-access";
import {isEmailConfigured} from "@/lib/email";
import {prisma} from "@/lib/prisma";
import {Link} from "@/i18n/navigation";

export default async function TeamPage() {
  const [locale,workspace]=await Promise.all([getLocale(),getActiveWorkspace("VIEWER")]);
  const ru=locale==="ru";
  if(!workspace)return <><PageHeading title={ru?"Команда":"Team"} subtitle={ru?"Участники и доступ к компании":"Workspace members and access"}/><div className="surface rounded-2xl p-8 text-center text-sm text-zinc-400">{ru?"Войдите и выберите компанию.":"Sign in and select a workspace."} <Link href="/login" className="text-violet-300">{ru?"Войти":"Sign in"}</Link></div></>;
  const canManage=workspace.membership.role==="OWNER"||workspace.membership.role==="ADMIN";
  const [members,invitations]=await Promise.all([
    prisma.membership.findMany({where:{organizationId:workspace.organization.id},select:{id:true,role:true,createdAt:true,user:{select:{name:true,email:true}}},orderBy:{createdAt:"asc"}}),
    canManage
      ? prisma.invitation.findMany({where:{organizationId:workspace.organization.id},select:{id:true,email:true,role:true,expiresAt:true,acceptedAt:true},orderBy:{createdAt:"desc"},take:20}).then(items=>items.map(invite=>({...invite,status:invite.acceptedAt?"ACCEPTED" as const:invite.expiresAt<=new Date()?"EXPIRED" as const:"PENDING" as const})))
      : Promise.resolve([])
  ]);
  return <><PageHeading title={ru?"Команда":"Team"} subtitle={ru?"Управление сотрудниками и правами доступа":"Manage workspace members and access roles"}/>{!isEmailConfigured()&&<div className="mb-5 rounded-xl border border-amber-400/20 bg-amber-400/5 px-4 py-3 text-xs leading-5 text-amber-100/80">{ru?"Почтовый сервис не настроен. Подтверждение адресов и автоматическая отправка приглашений пока отключены.":"Email delivery is not configured. Email verification and automatic invitation delivery are currently disabled."}</div>}{workspace.membership.role !== "VIEWER" && <TelegramStaffLink locale={locale} organizationId={workspace.organization.id}/>}<TeamManager locale={locale} organizationId={workspace.organization.id} currentMembershipId={workspace.membership.id} members={members} invitations={invitations} canManage={canManage} isOwner={workspace.membership.role==="OWNER"}/></>;
}
