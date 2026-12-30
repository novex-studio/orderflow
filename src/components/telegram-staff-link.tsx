"use client";

import {useState, useTransition} from "react";
import {createTelegramStaffLink} from "@/app/actions/telegram";

export function TelegramStaffLink({locale, organizationId}: {locale: string; organizationId: string}) {
  const ru = locale === "ru";
  const [command, setCommand] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();

  function generate() {
    setError("");
    setCopied(false);
    setCommand("");
    startTransition(async () => {
      const result = await createTelegramStaffLink(organizationId);
      if (!result.ok) {
        setError(ru ? "Не удалось создать код. Войдите в аккаунт и выберите компанию." : "Could not create a code. Sign in and select a workspace.");
        return;
      }
      setCommand(result.command);
    });
  }

  async function copyCommand() {
    setError("");
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(command);
      } else {
        throw new Error("Clipboard API unavailable");
      }
      setCopied(true);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = command;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      const success = document.execCommand("copy");
      document.body.removeChild(textarea);
      if (success) {
        setCopied(true);
      } else {
        setError(ru ? "Не удалось скопировать. Нажмите и удерживайте команду, чтобы скопировать её вручную." : "Copy failed. Press and hold the command to copy it manually.");
      }
    }
  }

  return <section className="surface mb-5 rounded-2xl p-5">
    <h2 className="text-sm font-semibold">{ru ? "Уведомления в Telegram" : "Telegram staff alerts"}</h2>
    <p className="mt-1 text-xs leading-5 text-zinc-500">
      {ru ? "Привяжите свой Telegram к этой компании, чтобы получать сообщения о новых заказах. Код одноразовый и действует 10 минут." : "Link your Telegram account to this workspace to receive new-order alerts. The one-time code expires in 10 minutes."}
    </p>
    <button type="button" onClick={generate} disabled={pending} className="mt-3 rounded-xl border border-line px-3 py-2 text-xs font-medium text-white hover:border-accent disabled:opacity-50">
      {pending ? (ru ? "Создание…" : "Generating…") : (ru ? "Создать код привязки" : "Generate link code")}
    </button>
    {error && <p role="alert" className="mt-3 text-xs text-red-300">{error}</p>}
    {command && <div className="mt-3 rounded-xl border border-line bg-black/20 p-3">
      <p className="text-xs text-zinc-400">{ru ? "Откройте Telegram-бот OrderFlow и отправьте ему эту команду:" : "Open the OrderFlow Telegram bot and send this command:"}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <code className="min-w-0 flex-1 break-all text-xs text-emerald-300">{command}</code>
        <button type="button" onClick={copyCommand} className="rounded-lg border border-line px-3 py-2 text-xs hover:text-white">{copied ? (ru ? "Скопировано" : "Copied") : (ru ? "Копировать" : "Copy")}</button>
      </div>
    </div>}
  </section>;
}
