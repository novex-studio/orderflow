import {getLocale} from "next-intl/server";
import {Link} from "@/i18n/navigation";

export default async function NotFound() {
  const locale = await getLocale();
  const ru = locale === "ru";
  return (
    <main className="surface mx-auto max-w-xl rounded-2xl p-8 text-center">
      <p className="text-xs font-medium uppercase tracking-widest text-accent">404 · OrderFlow</p>
      <h1 className="mt-3 text-xl font-semibold text-white">{ru ? "Страница не найдена" : "Page not found"}</h1>
      <p className="mt-2 text-sm text-zinc-400">{ru ? "Возможно, ссылка устарела или адрес введён неверно." : "The link may be outdated or the address may be incorrect."}</p>
      <Link href="/" className="mt-6 inline-flex rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white">{ru ? "На главную" : "Back to dashboard"}</Link>
    </main>
  );
}
