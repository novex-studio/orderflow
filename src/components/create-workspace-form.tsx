"use client";

import {FormEvent, useEffect, useRef, useState, useTransition} from "react";
import {useRouter} from "next/navigation";
import {createOrganization} from "@/app/actions/organizations";

const COMMON_TIME_ZONES = [
  "UTC",
  "Europe/Vienna",
  "Europe/Berlin",
  "Europe/Paris",
  "Europe/London",
  "Europe/Moscow",
  "Europe/Tallinn",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney"
];

export function CreateWorkspaceForm({locale}: {locale: string}) {
  const router = useRouter();
  const submitted = useRef(false);
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [timezone, setTimezone] = useState("UTC");
  const [detectedTimeZone, setDetectedTimeZone] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const ru = locale === "ru";

  useEffect(() => {
    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (detected) {
        setDetectedTimeZone(detected);
        setTimezone(detected);
      }
    } catch {
      // Keep UTC when the browser does not expose an IANA time zone.
    }
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitted.current) return;
    submitted.current = true;
    setError("");
    startTransition(async () => {
      try {
        const result = await createOrganization({name, currency, timezone, locale});
        if (!result.ok) {
          submitted.current = false;
          const message = result.error === "UNAUTHORIZED"
            ? (ru ? "Сначала войдите в аккаунт." : "Please sign in first.")
            : result.error === "CREATE_FAILED"
              ? (ru ? `Не удалось создать компанию. Код ошибки: ${result.reference ?? "unknown"}` : `Could not create workspace. Error reference: ${result.reference ?? "unknown"}`)
              : (ru ? "Проверьте название компании и настройки." : "Check the workspace details and try again.");
          setError(message);
          return;
        }
        router.push(`/${locale}`);
        router.refresh();
      } catch {
        submitted.current = false;
        setError(ru
          ? "Не удалось выполнить запрос. Если компания уже появилась в списке, не отправляйте форму повторно."
          : "The request failed. If the workspace already appears in the list, do not submit the form again.");
      }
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
          {detectedTimeZone && !COMMON_TIME_ZONES.includes(detectedTimeZone) && <option value={detectedTimeZone}>{detectedTimeZone} — {ru ? "определён автоматически" : "detected automatically"}</option>}
          {COMMON_TIME_ZONES.map((zone) => <option key={zone} value={zone}>{zone}{zone === detectedTimeZone ? (ru ? " — ваш часовой пояс" : " — your time zone") : ""}</option>)}
        </select>
      </label>
      {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
      <button disabled={pending} className="w-full rounded-xl bg-accent py-3 text-sm font-semibold text-white disabled:opacity-50">
        {pending ? (ru ? "Создаём…" : "Creating…") : (ru ? "Создать рабочее пространство" : "Create workspace")}
      </button>
    </form>
  );
}
