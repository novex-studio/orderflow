"use client";

import {useState,useTransition} from "react";
import {useRouter} from "next/navigation";
import {acceptInvitation} from "@/app/actions/team";

export function AcceptInvitationButton({token,locale}:{token:string;locale:string}) {
  const ru=locale==="ru";const router=useRouter();const [error,setError]=useState("");const [pending,startTransition]=useTransition();
  const labels:Record<string,string>={EMAIL_NOT_VERIFIED:ru?"Подтвердите адрес электронной почты, прежде чем принять приглашение. Проверка почты пока не настроена в этой версии.":"Verify your email address before accepting this invitation. Email verification is not configured in this preview yet.",ALREADY_USED:ru?"Это приглашение уже использовано.":"This invitation has already been used.",UNAUTHENTICATED:ru?"Сначала войдите в аккаунт, приглашённый на этот адрес.":"Sign in with the email address this invitation was sent to.",EMAIL_MISMATCH:ru?"Приглашение отправлено на другой адрес.":"This invitation was sent to a different email address.",EXPIRED:ru?"Ссылка недействительна или срок её действия истёк.":"This invitation is invalid or has expired.",ALREADY_MEMBER:ru?"Вы уже состоите в этой компании.":"You are already a member of this workspace."};
  function accept(){setError("");startTransition(async()=>{const result=await acceptInvitation(token);if(!result.ok){setError(labels[result.error]??(ru?"Не удалось принять приглашение.":"Could not accept this invitation."));return;}router.push(`/${locale}`);router.refresh();});}
  return <div><button onClick={accept} disabled={pending} className="w-full rounded-xl bg-accent px-4 py-3 text-sm font-semibold disabled:opacity-50">{pending?(ru?"Подключение…":"Joining…"):(ru?"Принять приглашение":"Accept invitation")}</button>{error&&<p role="alert" className="mt-3 text-xs text-red-300">{error}</p>}</div>;
}