import Link from "next/link";
import {LockKeyhole} from "lucide-react";
import {AuthForm} from "@/components/auth-form";
import {isEmailVerificationEnabled} from "@/lib/email";

export default async function LoginPage({params}: {params: Promise<{locale: string}>}) {
  const {locale} = await params;
  const ru = locale === "ru";

  return (
    <div className="mx-auto max-w-md pt-8">
      <div className="mb-6">
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[.18em] text-accent">ORDERFLOW</p>
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-accent/10 text-accent"><LockKeyhole size={20}/></div>
        <h1 className="text-2xl font-semibold tracking-tight">{ru ? "С возвращением" : "Welcome back"}</h1>
        <p className="mt-2 text-sm text-zinc-500">{ru ? "Войдите в рабочее пространство." : "Sign in to your workspace."}</p>
      </div>
      <section className="surface rounded-2xl p-6">
        <AuthForm mode="login" locale={locale} emailVerificationEnabled={isEmailVerificationEnabled()}/>
        <p className="mt-5 text-center text-xs text-zinc-500">
          {ru ? "Ещё нет аккаунта?" : "New to OrderFlow?"}{" "}
          <Link className="font-medium text-violet-300 hover:text-white" href={`/${locale}/register`}>{ru ? "Создать аккаунт" : "Create an account"}</Link>
        </p>
      </section>
      <p className="mt-4 text-center text-[10px] text-zinc-600">{ru ? "Демонстрационная версия. Не используйте рабочие пароли." : "Portfolio preview. Do not reuse important passwords."}</p>
    </div>
  );
}
