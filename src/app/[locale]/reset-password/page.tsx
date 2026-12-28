import Link from "next/link";
import {ResetPasswordForm} from "@/components/reset-password-form";
import {isEmailConfigured} from "@/lib/email";

export default async function ResetPasswordPage({
  params,
  searchParams
}: {
  params: Promise<{locale: string}>;
  searchParams: Promise<{token?: string | string[]; error?: string | string[]}>;
}) {
  const [{locale}, query] = await Promise.all([params, searchParams]);
  const ru = locale === "ru";
  const tokenValue = Array.isArray(query.token) ? query.token[0] : query.token;
  const token = tokenValue;
  const errorValue = Array.isArray(query.error) ? query.error[0] : query.error;
  const invalidToken = errorValue === "INVALID_TOKEN";

  return (
    <div className="mx-auto max-w-md pt-8">
      <div className="mb-6">
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[.18em] text-accent">ORDERFLOW</p>
        <h1 className="text-2xl font-semibold tracking-tight">{token ? (ru ? "Новый пароль" : "Choose a new password") : (ru ? "Восстановление пароля" : "Reset your password")}</h1>
        <p className="mt-2 text-sm text-zinc-500">{token ? (ru ? "Создайте новый пароль для своего аккаунта." : "Create a new password for your account.") : (ru ? "Укажите почту, связанную с аккаунтом." : "Enter the email address associated with your account.")}</p>
      </div>
      <section className="surface rounded-2xl p-6">
        {invalidToken && <p role="alert" className="mb-4 rounded-xl border border-red-400/20 bg-red-400/5 px-3 py-2 text-xs text-red-300">{ru ? "Ссылка недействительна или срок её действия истёк. Запросите новую." : "This reset link is invalid or expired. Request a new one."}</p>}
        <ResetPasswordForm locale={locale} token={token} emailEnabled={isEmailConfigured()}/>
        <p className="mt-5 text-center text-xs text-zinc-500"><Link className="font-medium text-violet-300 hover:text-white" href={`/${locale}/login`}>{ru ? "Вернуться ко входу" : "Back to sign in"}</Link></p>
      </section>
      <p className="mt-4 text-center text-[10px] text-zinc-600">{ru ? "Демонстрационная версия. Не используйте рабочие пароли." : "Portfolio preview. Do not reuse important passwords."}</p>
    </div>
  );
}
