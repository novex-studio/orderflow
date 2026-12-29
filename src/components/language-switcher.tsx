"use client";

import {useLocale} from "next-intl";
import {usePathname, useRouter} from "@/i18n/navigation";

export function LanguageSwitcher() {
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const nextLocale = locale === "en" ? "ru" : "en";

  return (
    <button
      type="button"
      onClick={() => router.replace(pathname, {locale: nextLocale})}
      className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-zinc-300 transition hover:border-accent/60 hover:text-white"
      aria-label={locale === "en" ? "Switch language to Russian" : "Switch language to English"}
    >
      {locale.toUpperCase()}
    </button>
  );
}
