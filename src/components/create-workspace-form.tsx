"use client";

import {FormEvent, useState, useTransition} from "react";
import {useRouter} from "next/navigation";
import {createOrganization} from "@/app/actions/organizations";

export function CreateWorkspaceForm({locale}: {locale: string}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [timezone, setTimezone] = useState("UTC");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const ru = locale === "ru";

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    startTransition(async () => {
      const result = await createOrganization({name, currency, timezone, locale});
      if (!result.ok) {
        setError(result.error === "UNAUTHORIZED"
          ? (ru ? "Сначала войдите в аккаунт." : "Please sign in first.")
          : (ru ? "Проверьте название компании и настройки." : "Check the workspace details and try again."));
        return;
      }
      router.push(`/${locale}`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block text-xs text-zinc-400">
        {ru ? "Название компании" : "Workspace name"}
        <input required minLength={2} maxLength={80} value={name} onChange={(event) => setName(event.target.value)} placeholder={ru ? "Например, Моя компания" : "e.g. Acme Studio"} className="mt-2 w-full rounded-xl border border-line bg-black/20 px-3 py-3 text-sm text-white outline-none focus:border-accent"/>
      </label>
      <label className="block text-xs text-zinc-400">
        {ru ? "Валюта" : "Currency"}
        <select value={currency} onChange={(event) => setCurrency(event.target.value)} className="mt-2 w-full rounded-xl border border-line bg-[#111114] px-3 py-3 text-sm text-white outline-none focus:border-accent">
          <option value="USD">USD — US Dollar</option>
          <option value="EUR">EUR — Euro</option>
          <option value="GBP">GBP — Pound Sterling</option>
          <option value="RUB">RUB — Russian Ruble</option>
        </select>
      </label>
      <label className="block text-xs text-zinc-400">
        {ru ? "Часовой пояс" : "Time zone"}
        <select value={timezone} onChange={(event) => setTimezone(event.target.value)} className="mt-2 w-full rounded-xl border border-line bg-[#111114] px-3 py-3 text-sm text-white outline-none focus:border-accent">
          <option value="UTC">UTC</option>
          <option value="Europe/Tallinn">Europe/Tallinn</option>
          <option value="Europe/London">Europe/London</option>
          <option value="Europe/Moscow">Europe/Moscow</option>
          <option value="America/New_York">America/New_York</option>
          <option value="America/Los_Angeles">America/Los_Angeles</option>
        </select>
      </label>
      {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
      <button disabled={pending} className="w-full rounded-xl bg-accent py-3 text-sm font-semibold text-white disabled:opacity-50">
        {pending ? (ru ? "Создаём…" : "Creating…") : (ru ? "Создать рабочее пространство" : "Create workspace")}
      </button>
    </form>
  );
}
