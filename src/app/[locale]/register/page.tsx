import Link from "next/link";
import {AuthForm} from "@/components/auth-form";
import {isEmailVerificationEnabled} from "@/lib/email";

export default async function RegisterPage({params}: {params: Promise<{locale: string}>}) {
  const {locale} = await params;
  const ru = locale === "ru";

  return (
    <div className="mx-auto max-w-md pt-8">
      <div className="mb-6">
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[.18em] text-accent">ORDERFLOW</p>
        <h1 className="text-2xl font-semibold tracking-tight">{ru ? "Создать аккаунт" : "Create your account"}</h1>
        <p className="mt-2 text-sm text-zinc-500">{ru ? "Начните организовывать работу компании." : "Set up your workspace and bring your operations together."}</p>
      </div>
      <section className="surface rounded-2xl p-6">
        <AuthForm mode="register" locale={locale} emailVerificationEnabled={isEmailVerificationEnabled()}/>
        <p className="mt-5 text-center text-xs text-zinc-500">
          {ru ? "Уже есть аккаунт?" : "Already have an account?"}{" "}
          <Link className="font-medium text-violet-300 hover:text-white" href={`/${locale}/login`}>{ru ? "Войти" : "Sign in"}</Link>
        </p>
      </section>
      <p className="mt-4 text-center text-[10px] text-zinc-600">{ru ? "Демонстрационная версия. Не используйте рабочие пароли." : "Portfolio preview. Do not reuse important passwords."}</p>
    </div>
  );
}
