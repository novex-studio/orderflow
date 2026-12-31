"use client";

import {FormEvent, useState} from "react";
import {useRouter} from "next/navigation";
import {authClient} from "@/lib/auth-client";

type ResetPasswordFormProps = {
  locale: string;
  token?: string;
  emailEnabled: boolean;
};

export function ResetPasswordForm({locale, token, emailEnabled}: ResetPasswordFormProps) {
  const router = useRouter();
  const ru = locale === "ru";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);

    try {
      if (token) {
        if (password.length < 10 || password.length > 128) {
          setError(ru ? "Пароль должен содержать от 10 до 128 символов." : "Password must be between 10 and 128 characters.");
          return;
        }
        if (password !== confirmPassword) {
          setError(ru ? "Пароли не совпадают." : "Passwords do not match.");
          return;
        }
        const result = await authClient.resetPassword({newPassword: password, token});
        if (result.error) {
          setError(ru ? "Ссылка недействительна или срок её действия истёк. Запросите новую." : "This reset link is invalid or expired. Request a new one.");
          return;
        }
        setNotice(ru ? "Пароль обновлён. Теперь войдите с новым паролем." : "Password updated. You can now sign in with your new password.");
        window.setTimeout(() => router.push(`/${locale}/login`), 1200);
      } else {
        const result = await authClient.requestPasswordReset({
          email: email.trim(),
          redirectTo: `${window.location.origin}/${locale}/reset-password`
        });
        if (result.error) {
          setError(ru ? "Не удалось отправить запрос. Попробуйте позже." : "Could not submit the request. Please try again later.");
          return;
        }
        setNotice(ru
          ? "Если для этого адреса существует аккаунт, письмо со ссылкой для сброса пароля будет отправлено. Проверьте также папку «Спам»."
          : "If an account exists for this address, a password reset email will be sent. Check your spam folder too.");
      }
    } catch {
      setError(ru ? "Сервис временно недоступен. Попробуйте позже." : "The service is temporarily unavailable. Please try again later.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {token ? (
        <>
          <label className="block text-xs text-zinc-400">
            {ru ? "Новый пароль" : "New password"}
            <input required type="password" minLength={10} maxLength={128} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-line bg-black/20 px-3 py-3 text-sm text-white outline-none transition focus:border-accent"/>
          </label>
          <label className="block text-xs text-zinc-400">
            {ru ? "Повторите пароль" : "Confirm new password"}
            <input required type="password" minLength={10} maxLength={128} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-line bg-black/20 px-3 py-3 text-sm text-white outline-none transition focus:border-accent"/>
          </label>
        </>
      ) : (
        <>
          {!emailEnabled ? (
            <p className="rounded-xl border border-amber-400/20 bg-amber-400/5 px-3 py-3 text-xs leading-5 text-amber-200">
              {ru ? "Отправка писем пока не настроена. Восстановление пароля станет доступно после настройки почтового отправителя." : "Email delivery is not configured yet. Password recovery will be available after an email sender is configured."}
            </p>
          ) : (
            <label className="block text-xs text-zinc-400">
              {ru ? "Электронная почта" : "Email address"}
              <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-xl border border-line bg-black/20 px-3 py-3 text-sm text-white outline-none transition focus:border-accent"/>
            </label>
          )}
        </>
      )}
      {error && <p role="alert" className="rounded-xl border border-red-400/20 bg-red-400/5 px-3 py-2 text-xs text-red-300">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-400/20 bg-emerald-400/5 px-3 py-3 text-xs leading-5 text-emerald-200">{notice}</p>}
      <button disabled={loading || (!token && !emailEnabled)} className="w-full rounded-xl bg-accent py-3 text-sm font-semibold text-white transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-50">
        {loading ? (ru ? "Подождите…" : "Please wait…") : token ? (ru ? "Сохранить новый пароль" : "Save new password") : (ru ? "Отправить ссылку" : "Send reset link")}
      </button>
    </form>
  );
}
