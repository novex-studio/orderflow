"use client";

import {useMemo, useState, useTransition} from "react";
import {useRouter} from "next/navigation";
import {updateOrganizationSettings} from "@/app/actions/organization-settings";

const CURRENCIES = [
  ["USD", "US Dollar"], ["EUR", "Euro"], ["GBP", "Pound Sterling"],
  ["RUB", "Russian Ruble"], ["CAD", "Canadian Dollar"], ["AUD", "Australian Dollar"],
  ["CHF", "Swiss Franc"], ["CNY", "Chinese Yuan"], ["JPY", "Japanese Yen"],
  ["PLN", "Polish Zloty"], ["SEK", "Swedish Krona"], ["NOK", "Norwegian Krone"],
  ["DKK", "Danish Krone"], ["CZK", "Czech Koruna"], ["TRY", "Turkish Lira"],
  ["UAH", "Ukrainian Hryvnia"], ["AED", "UAE Dirham"], ["INR", "Indian Rupee"]
] as const;

export function OrganizationSettingsForm({
  locale,
  currency,
  timezone,
  canEdit
}: {
  locale: string;
  currency: string;
  timezone: string;
  canEdit: boolean;
}) {
  const ru = locale === "ru";
  const router = useRouter();
  const [language, setLanguage] = useState(locale);
  const [selectedCurrency, setSelectedCurrency] = useState(currency);
  const [selectedTimezone, setSelectedTimezone] = useState(timezone);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [pending, startTransition] = useTransition();

  const timezones = useMemo(() => {
    let values: string[] = [];
    try {
      values = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
    } catch {}
    return Array.from(new Set([timezone, selectedTimezone, "UTC", ...values])).filter(Boolean).sort();
  }, [timezone, selectedTimezone]);

  function save() {
    setMessage("");
    setIsError(false);
    startTransition(async () => {
      const result = await updateOrganizationSettings({
        locale: language,
        currency: selectedCurrency,
        timezone: selectedTimezone
      });
      if (!result.ok) {
        setIsError(true);
        setMessage(result.error === "FORBIDDEN"
          ? (ru ? "Недостаточно прав для изменения настроек." : "You do not have permission to change settings.")
          : (ru ? "Не удалось сохранить настройки. Проверьте значения и попробуйте снова." : "Could not save settings. Check the values and try again."));
        return;
      }
      setMessage(ru ? "Настройки сохранены." : "Settings saved.");
      router.refresh();
    });
  }

  const fieldClass = "mt-2 w-full rounded-xl border border-line bg-[#111114] px-3 py-3 text-sm text-white outline-none focus:border-accent disabled:opacity-60";

  return (
    <section className="surface max-w-3xl rounded-2xl p-5 md:p-7">
      <h2 className="mb-5 text-sm font-semibold">{ru ? "Профиль компании" : "Workspace profile"}</h2>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block text-xs text-zinc-400">
          {ru ? "Язык по умолчанию" : "Default language"}
          <select className={fieldClass} value={language} onChange={e => setLanguage(e.target.value)} disabled={!canEdit || pending}>
            <option value="ru">Русский</option>
            <option value="en">English</option>
          </select>
        </label>
        <label className="block text-xs text-zinc-400">
          {ru ? "Валюта по умолчанию" : "Default currency"}
          <select className={fieldClass} value={selectedCurrency} onChange={e => setSelectedCurrency(e.target.value)} disabled={!canEdit || pending}>
            {!CURRENCIES.some(([code]) => code === selectedCurrency) && <option value={selectedCurrency}>{selectedCurrency}</option>}
            {CURRENCIES.map(([code, name]) => <option key={code} value={code}>{code} — {name}</option>)}
          </select>
        </label>
        <label className="block text-xs text-zinc-400 sm:col-span-2">
          {ru ? "Часовой пояс" : "Time zone"}
          <select className={fieldClass} value={selectedTimezone} onChange={e => setSelectedTimezone(e.target.value)} disabled={!canEdit || pending}>
            {timezones.map(zone => <option key={zone} value={zone}>{zone}</option>)}
          </select>
        </label>
      </div>
      {canEdit ? (
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button type="button" onClick={save} disabled={pending} className="rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">
            {pending ? (ru ? "Сохраняем…" : "Saving…") : (ru ? "Сохранить изменения" : "Save changes")}
          </button>
          {message && <p role="status" className={`text-xs ${isError ? "text-red-300" : "text-emerald-300"}`}>{message}</p>}
        </div>
      ) : (
        <p className="mt-5 rounded-xl bg-white/[.035] p-3 text-xs text-zinc-500">
          {ru ? "Изменять настройки компании могут только владелец и администратор." : "Only the owner and administrators can change workspace settings."}
        </p>
      )}
    </section>
  );
}
