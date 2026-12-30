"use client";

import {useEffect} from "react";
import {useTranslations} from "next-intl";
import {Link} from "@/i18n/navigation";

export default function ErrorPage({error, reset}:{error:Error & {digest?:string};reset:()=>void}) {
  const t = useTranslations("errors");

  useEffect(() => {
    console.error("[app] Route error", {message: error.message, digest: error.digest});
  }, [error]);

  return (
    <main className="surface mx-auto max-w-xl rounded-2xl p-8 text-center">
      <p className="text-xs font-medium uppercase tracking-widest text-red-300">500 · OrderFlow</p>
      <h1 className="mt-3 text-xl font-semibold text-white">{t("title")}</h1>
      <p className="mt-2 text-sm text-zinc-400">{t("description")}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={reset} className="rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white">{t("tryAgain")}</button>
        <Link href="/orders" className="rounded-lg border border-line px-4 py-2.5 text-sm text-zinc-300">{t("openOrders")}</Link>
      </div>
      {error.digest ? <p className="mt-5 text-[10px] text-zinc-600">Reference: {error.digest}</p> : null}
    </main>
  );
}
