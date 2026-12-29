import type {Metadata} from "next";
import {NextIntlClientProvider} from "next-intl";
import {getMessages, setRequestLocale} from "next-intl/server";
import {notFound} from "next/navigation";
import {routing} from "@/i18n/routing";
import {AppShell} from "@/components/app-shell";
import "../globals.css";

export const metadata: Metadata = {
  title: "OrderFlow — Business OS",
  description: "A calmer way to manage orders, products and customers."
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({locale}));
}

export default async function LocaleLayout({children, params}: {children: React.ReactNode; params: Promise<{locale: string}>}) {
  const {locale} = await params;
  if (!routing.locales.includes(locale as "en" | "ru")) notFound();
  setRequestLocale(locale);
  const messages = await getMessages();
  return <html lang={locale}><body><NextIntlClientProvider messages={messages}><AppShell>{children}</AppShell></NextIntlClientProvider></body></html>;
}
