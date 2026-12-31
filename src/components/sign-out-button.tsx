"use client";

import {useState} from "react";
import {useRouter} from "next/navigation";
import {authClient} from "@/lib/auth-client";

export function SignOutButton({locale}:{locale:string}) {
  const router=useRouter();
  const [pending,setPending]=useState(false);
  const [error,setError]=useState(false);
  async function signOut() {
    setPending(true);
    setError(false);
    try {
      const result=await authClient.signOut();
      if(result.error) {
        setError(true);
        return;
      }
      router.replace(`/${locale}/login`);
      router.refresh();
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }
  return <div className="flex items-center gap-2">
    {error&&<span role="alert" className="text-[10px] text-red-300">{locale==="ru"?"Не удалось выйти":"Sign out failed"}</span>}
    <button type="button" onClick={signOut} disabled={pending} className="rounded-lg border border-line px-3 py-2 text-xs text-zinc-300 transition hover:border-red-400/40 hover:text-white disabled:opacity-50">
      {pending?(locale==="ru"?"Выход…":"Signing out…"):(locale==="ru"?"Выйти":"Sign out")}
    </button>
  </div>;
}
