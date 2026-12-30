"use client";

import {FormEvent, useState, useTransition} from "react";
import {createInvitation, removeMember, revokeInvitation, updateMemberRole} from "@/app/actions/team";

type Member = {id:string; role:string; user:{name:string|null;email:string}};
type Invite = {id:string;email:string;role:string;expiresAt:Date;acceptedAt:Date|null;status:"PENDING"|"ACCEPTED"|"EXPIRED"};
export function TeamManager({locale, organizationId, currentMembershipId, members, invitations, canManage, isOwner}: {locale:string;organizationId:string;currentMembershipId:string;members:Member[];invitations:Invite[];canManage:boolean;isOwner:boolean}) {
  const ru=locale==="ru";
  const [email,setEmail]=useState("");
  const [role,setRole]=useState("MANAGER");
  const [link,setLink]=useState("");
  const [emailSent,setEmailSent]=useState(false);
  const [copied,setCopied]=useState(false);
  const [error,setError]=useState("");
  const [pending,startTransition]=useTransition();
  const messages:Record<string,string>={
    FORBIDDEN:ru?"Недостаточно прав.":"You do not have permission.",
    INVALID_INPUT:ru?"Проверьте адрес электронной почты.":"Enter a valid email address.",
    ROLE_FORBIDDEN:ru?"Только владелец может приглашать администраторов.":"Only the owner can invite admins.",
    ALREADY_MEMBER:ru?"Этот пользователь уже в команде.":"This user is already a member.",
    EMAIL_NOT_CONFIGURED:ru?"Приглашения недоступны: сначала настройте подтверждённую почту.":"Invitations are disabled until verified email delivery is configured.",
    RATE_LIMITED:ru?"Слишком много приглашений. Попробуйте позже.":"Too many invitations. Try again later."
  };
  function invite(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();setError("");setLink("");setEmailSent(false);
    startTransition(async()=>{
      const result=await createInvitation({email,role},locale,organizationId);
      if(!result.ok){setError(messages[result.error ?? ""]??(ru?"Не удалось создать приглашение.":"Could not create invitation."));return;}
      setLink(result.inviteUrl);setEmailSent(result.emailSent);setEmail("");
    });
  }
  return <div className="space-y-6">
    {canManage&&<section className="surface rounded-2xl p-5">
      <h2 className="text-sm font-semibold">{ru?"Пригласить сотрудника":"Invite a teammate"}</h2>
      <p className="mt-1 text-xs text-zinc-500">{ru?"Ссылка действует 7 дней. Приглашения доступны после настройки подтверждённой отправки почты; если письмо не доставлено, можно скопировать созданную ссылку.":"The link is valid for 7 days. Invitations are available after verified email delivery is configured; if delivery fails, you can copy and share the generated link."}</p>
      <form onSubmit={invite} className="mt-4 grid gap-3 md:grid-cols-[1fr_170px_auto]">
        <input type="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} placeholder={ru?"email@company.com":"name@company.com"} className="rounded-xl border border-line bg-black/20 px-3 py-3 text-sm text-white outline-none focus:border-accent"/>
        <select value={role} onChange={e=>setRole(e.target.value)} className="rounded-xl border border-line bg-[#111114] px-3 py-3 text-sm text-white">
          {isOwner&&<option value="ADMIN">Admin</option>}<option value="MANAGER">Manager</option><option value="VIEWER">Viewer</option>
        </select>
        <button disabled={pending} className="rounded-xl bg-accent px-4 py-3 text-sm font-semibold disabled:opacity-50">{pending?(ru?"Создание…":"Creating…"):(ru?"Пригласить":"Invite")}</button>
      </form>
      {error&&<p role="alert" className="mt-3 text-xs text-red-300">{error}</p>}
      {link&&<div className="mt-4 rounded-xl border border-emerald-500/20 bg-emerald-500/[.05] p-3"><p className="mb-2 text-xs text-emerald-300">{emailSent?(ru?"Приглашение отправлено на почту.":"Invitation email sent successfully."):(ru?"Ссылка создана, но письмо не отправлено. Скопируйте ссылку и передайте её сотруднику.":"Invite created, but email was not sent. Copy the link and share it with the teammate.")}</p><div className="flex flex-col gap-2 sm:flex-row"><input readOnly value={link} className="min-w-0 flex-1 rounded-lg border border-line bg-black/30 px-2 py-2 text-xs text-zinc-300"/><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(link);setCopied(true);}catch{setError(ru?"Не удалось скопировать ссылку. Выделите её и скопируйте вручную.":"Could not copy the link. Select it and copy manually.");}}} className="rounded-lg border border-line px-3 py-2 text-xs hover:text-white">{copied?(ru?"Скопировано":"Copied"):(ru?"Копировать":"Copy link")}</button></div></div>}
    </section>}
    <section className="surface overflow-hidden rounded-2xl">
      <div className="border-b border-line px-5 py-4"><h2 className="text-sm font-semibold">{ru?"Сотрудники":"Members"} <span className="ml-2 text-xs font-normal text-zinc-500">{members.length}</span></h2></div>
      <div className="divide-y divide-line">{members.map(member=><div key={member.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"><div className="min-w-0"><p className="truncate text-sm font-medium">{member.user.name||member.user.email}</p><p className="mt-1 text-xs text-zinc-500">{member.user.email}</p></div><div className="flex items-center gap-2"><span className="rounded-lg border border-line px-2.5 py-1.5 text-[10px] text-zinc-400">{member.role}</span>{canManage&&member.id!==currentMembershipId&&member.role!=="OWNER"&&(isOwner||member.role!=="ADMIN")&&<><form action={updateMemberRole} className="flex items-center gap-1"><input type="hidden" name="locale" value={locale}/><input type="hidden" name="organizationId" value={organizationId}/><input type="hidden" name="membershipId" value={member.id}/><select name="role" defaultValue={member.role} className="max-w-[115px] rounded-lg border border-line bg-[#111114] px-2 py-1.5 text-[10px] text-white">{isOwner&&<option value="ADMIN">Admin</option>}<option value="MANAGER">Manager</option><option value="VIEWER">Viewer</option></select><button className="rounded-lg border border-line px-2 py-1.5 text-[10px] hover:text-white">{ru?"Сохранить":"Save"}</button></form><form action={removeMember}><input type="hidden" name="locale" value={locale}/><input type="hidden" name="organizationId" value={organizationId}/><input type="hidden" name="membershipId" value={member.id}/><button className="rounded-lg border border-red-500/20 px-2 py-1.5 text-[10px] text-red-300 hover:bg-red-500/10">{ru?"Удалить":"Remove"}</button></form></>}</div></div>)}</div>
    </section>
    {invitations.length>0&&<section className="surface overflow-hidden rounded-2xl"><div className="border-b border-line px-5 py-4"><h2 className="text-sm font-semibold">{ru?"История приглашений":"Invitation history"}</h2></div><div className="divide-y divide-line">{invitations.map(invite=><div key={invite.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"><div><p className="text-sm">{invite.email}</p><p className="mt-1 text-[10px] text-zinc-500">{invite.role} · {ru?"до":"expires"} {new Intl.DateTimeFormat(ru?"ru-RU":"en-US",{dateStyle:"medium"}).format(invite.expiresAt)}</p></div><div className="flex items-center gap-2"><span className={`rounded-lg border px-2.5 py-1.5 text-[10px] ${invite.status==="ACCEPTED"?"border-emerald-500/20 text-emerald-300":invite.status==="EXPIRED"?"border-zinc-500/20 text-zinc-500":"border-amber-500/20 text-amber-300"}`}>{invite.status==="ACCEPTED"?(ru?"Принято":"Accepted"):invite.status==="EXPIRED"?(ru?"Истекло":"Expired"):(ru?"Ожидает принятия":"Pending")}</span>{canManage&&invite.status==="PENDING"&&(isOwner||invite.role!=="ADMIN")&&<form action={revokeInvitation}><input type="hidden" name="locale" value={locale}/><input type="hidden" name="organizationId" value={organizationId}/><input type="hidden" name="invitationId" value={invite.id}/><button className="rounded-lg border border-line px-3 py-2 text-xs text-zinc-400 hover:text-white">{ru?"Отозвать":"Revoke"}</button></form>}</div></div>)}</div></section>}
  </div>;
}
