import Link from "next/link";
import {redirect} from "next/navigation";
import {headers} from "next/headers";
import {auth} from "@/lib/auth";
import {CreateWorkspaceForm} from "@/components/create-workspace-form";

export default async function NewWorkspacePage({params}: {params: Promise<{locale: string}>}) {
  const {locale} = await params;
  const ru = locale === "ru";
  const session = await auth.api.getSession({headers: await headers()});
  if (!session) redirect(`/${locale}/register`);
  return (
    <div className="mx-auto max-w-md pt-8">
      <p className="mb-2 text-[10px] font-semibold uppercase tracking-[.18em] text-accent">ORDERFLOW</p>
      <h1 className="text-2xl font-semibold tracking-tight">{ru ? "Настройте компанию" : "Set up your workspace"}</h1>
      <p className="mb-6 mt-2 text-sm text-zinc-500">{ru ? "Создайте отдельное пространство для бизнеса." : "Create an isolated workspace for your business."}</p>
      <section className="surface rounded-2xl p-6"><CreateWorkspaceForm locale={locale}/></section>
      <p className="mt-4 text-center text-xs text-zinc-500"><Link href={`/${locale}/login`} className="text-violet-300 hover:text-white">{ru ? "Вернуться ко входу" : "Back to sign in"}</Link></p>
    </div>
  );
}
