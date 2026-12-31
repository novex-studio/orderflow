import {getLocale} from "next-intl/server";
import {createHash} from "node:crypto";
import {PageHeading} from "@/components/page-heading";
import {AcceptInvitationButton} from "@/components/accept-invitation-button";
import {getCurrentSession} from "@/lib/tenant";
import {prisma} from "@/lib/prisma";
import {Link} from "@/i18n/navigation";

export default async function InvitePage({params}:{params:Promise<{token:string}>}) {
  const [{token},locale,session]=await Promise.all([params,getLocale(),getCurrentSession()]);
  const ru=locale==="ru";
  const tokenHash=createHash("sha256").update(token).digest("hex");
  const invitation=await prisma.invitation.findUnique({where:{tokenHash},include:{organization:true}});
  const valid=invitation&&!invitation.acceptedAt&&invitation.expiresAt>new Date();
  return <div className="mx-auto max-w-md pt-8"><PageHeading title={ru?"Приглашение в команду":"Workspace invitation"} subtitle={ru?"Вас пригласили присоединиться к рабочему пространству.":"You have been invited to join a workspace."}/><section className="surface rounded-2xl p-6">{!valid?<p className="text-sm text-zinc-400">{ru?"Ссылка недействительна или срок действия истёк.":"This invitation is invalid or has expired."}</p>:<><p className="text-sm text-zinc-300">{ru?"Компания:":"Workspace:"} <strong>{invitation.organization.name}</strong></p><p className="mt-2 text-xs text-zinc-500">{ru?"Роль:":"Role:"} {invitation.role} · {invitation.email}</p>{!session?<Link href="/login" className="mt-5 inline-flex w-full justify-center rounded-xl bg-accent px-4 py-3 text-sm font-semibold">{ru?"Войти":"Sign in"}</Link>:<div className="mt-5"><AcceptInvitationButton token={token} locale={locale}/></div>}</>}</section></div>;
}