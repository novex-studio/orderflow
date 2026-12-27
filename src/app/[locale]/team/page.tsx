import {getLocale} from "next-intl/server";
import {PageHeading} from "@/components/page-heading";
import {TeamManager} from "@/components/team-manager";
import {getActiveWorkspace} from "@/lib/workspace-access";
import {prisma} from "@/lib/prisma";
import {Link} from "@/i18n/navigation";

export default async function TeamPage() {
  const [locale,workspace]=await Promise.all([getLocale(),getActiveWorkspace("VIEWER")]);
  const ru=locale==="ru";
  if(!workspace)return <><PageHeading title={ru?"Команда":"Team"} subtitle={ru?"Участники и доступ к компании":"Workspace members and access"}/><div className="surface rounded-2xl p-8 text-center text-sm text-zinc-400">{ru?"Войдите и выберите компанию.":"Sign in and select a workspace."} <Link href="/login" className="text-violet-300">{ru?"Войти":"Sign in"}</Link></div></>;
  const [members,invitations]=await Promise.all([
    prisma.membership.findMany({where:{organizationId:workspace.organization.id},include:{user:{select:{name:true,email:true}}},orderBy:{createdAt:"asc"}}),
    prisma.invitation.findMany({where:{organizationId:workspace.organization.id,acceptedAt:null,expiresAt:{gt:new Date()}},orderBy:{createdAt:"desc"}})
  ]);
  const canManage=workspace.membership.role==="OWNER"||workspace.membership.role==="ADMIN";
  return <><PageHeading title={ru?"Команда":"Team"} subtitle={ru?"Управление сотрудниками и правами доступа":"Manage workspace members and access roles"}/><TeamManager locale={locale} members={members} invitations={invitations} canManage={canManage} isOwner={workspace.membership.role==="OWNER"}/></>;
}