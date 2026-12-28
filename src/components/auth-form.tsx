"use client";

import {FormEvent, useState} from "react";
import {useRouter} from "next/navigation";
import Link from "next/link";
import {authClient} from "@/lib/auth-client";

type AuthFormProps = {
  mode: "login" | "register";
  locale: string;
  emailVerificationEnabled?: boolean;
};

export function AuthForm({mode, locale, emailVerificationEnabled = false}: AuthFormProps) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const isRegister = mode === "register";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);

    try {
      const result = isRegister
        ? await authClient.signUp.email({name: name.trim(), email: email.trim(), password, callbackURL: `/${locale}`})
        : await authClient.signIn.email({email: email.trim(), password, callbackURL: `/${locale}`});

      if (result.error) {
        setError(result.error.message || (locale === "ru" ? "Не удалось выполнить запрос." : "Something went wrong."));
        return;
      }

      if (isRegister && emailVerificationEnabled) {
        setNotice(locale === "ru"
          ? "Аккаунт создан. Проверьте почту и перейдите по ссылке подтверждения. Ссылка действует один час."
          : "Account created. Check your inbox and follow the verification link. The link is valid for one hour.");
        return;
      }

      router.push(`/${locale}`);
      router.refresh();
    } catch {
      setError(locale === "ru"
        ? "Сервис авторизации пока не настроен. Проверьте подключение базы данных и секрет."
        : "Authentication is not configured yet. Check the database connection and auth secret.");
    } finally {
      setLoading(false);
    }
  }

  const ru = locale === "ru";

  async function resendVerification() {
    if (!email.trim()) {
      setError(ru ? "Сначала укажите электронную почту." : "Enter your email address first.");
      return;
    }
    setError("");
    setNotice("");
    setResending(true);
    try {
      const result = await authClient.sendVerificationEmail({
        email: email.trim(),
        callbackURL: `/${locale}`
      });
      if (result.error) {
        setError(ru
          ? "Не удалось отправить письмо. Проверьте настройки почты или попробуйте позже."
          : "Could not send the email. Check the email configuration or try again later.");
        return;
      }
      setNotice(ru
        ? "Если для этого адреса есть неподтверждённый аккаунт, письмо отправлено. Проверьте входящие и папку «Спам»."
        : "If an unverified account exists for this address, a verification email has been sent. Check your inbox and spam folder.");
    } catch {
      setError(ru ? "Не удалось отправить письмо. Попробуйте позже." : "Could not send the email. Please try again later.");
    } finally {
      setResending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {isRegister && (
        <label className="block text-xs text-zinc-400">
          {ru ? "Имя" : "Name"}
          <input required autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} className="mt-2 w-full rounded-xl border border-line bg-black/20 px-3 py-3 text-sm text-white outline-none transition focus:border-accent" />
        </label>
      )}
      <label className="block text-xs text-zinc-400">
        {ru ? "Электронная почта" : "Email address"}
        <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-xl border border-line bg-black/20 px-3 py-3 text-sm text-white outline-none transition focus:border-accent" />
      </label>
      <label className="block text-xs text-zinc-400">
        {ru ? "Пароль" : "Password"}
        <input required type="password" minLength={10} maxLength={128} autoComplete={isRegister ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-line bg-black/20 px-3 py-3 text-sm text-white outline-none transition focus:border-accent" />
        {isRegister && <span className="mt-1 block text-[10px] text-zinc-600">{ru ? "Не менее 10 символов." : "Use at least 10 characters."}</span>}
      </label>
      {!isRegister && <div className="text-right"><Link href={`/${locale}/reset-password`} className="text-xs text-violet-300 hover:text-white">{locale === "ru" ? "Забыли пароль?" : "Forgot password?"}</Link></div>}
      {error && <p role="alert" className="rounded-xl border border-red-400/20 bg-red-400/5 px-3 py-2 text-xs text-red-300">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-400/20 bg-emerald-400/5 px-3 py-3 text-xs leading-5 text-emerald-200">{notice}</p>}
      <button disabled={loading} className="w-full rounded-xl bg-accent py-3 text-sm font-semibold text-white transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-50">
        {loading ? (ru ? "Подождите…" : "Please wait…") : isRegister ? (ru ? "Создать аккаунт" : "Create account") : (ru ? "Войти" : "Sign in")}
      </button>
      {!isRegister && emailVerificationEnabled && (
        <button
          type="button"
          disabled={loading || resending}
          onClick={resendVerification}
          className="w-full rounded-xl border border-line py-2.5 text-xs text-zinc-300 transition hover:border-accent/50 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {resending ? (ru ? "Отправляем…" : "Sending…") : (ru ? "Отправить письмо подтверждения ещё раз" : "Resend verification email")}
        </button>
      )}
    </form>
  );
}
