import {ReactNode} from "react";
import {getLocale, getTranslations} from "next-intl/server";
import {LayoutDashboard, ShoppingBag, Package, Users, ChartNoAxesCombined, Settings, Search, Bell, LifeBuoy, Command, UsersRound, Activity} from "lucide-react";
import {Link} from "@/i18n/navigation";
import {LanguageSwitcher} from "./language-switcher";
import {WorkspaceSwitcher} from "./workspace-switcher";
import {SignOutButton} from "./sign-out-button";
import {getWorkspaceContext} from "@/lib/workspace-context";

const items = [
  {key:"overview",href:"/",icon:LayoutDashboard},
  {key:"orders",href:"/orders",icon:ShoppingBag},
  {key:"products",href:"/products",icon:Package},
  {key:"customers",href:"/customers",icon:Users},
  {key:"analytics",href:"/analytics",icon:ChartNoAxesCombined},
  {key:"team",href:"/team",icon:UsersRound},
  {key:"activity",href:"/activity",icon:Activity},
] as const;

export async function AppShell({children}: {children: ReactNode}) {
  const [t, locale, workspaceContext] = await Promise.all([
    getTranslations(),
    getLocale(),
    getWorkspaceContext()
  ]);
  const workspaceSwitcher = workspaceContext ? (
    <WorkspaceSwitcher
      locale={locale}
      memberships={workspaceContext.memberships}
      activeOrganizationId={workspaceContext.activeMembership?.organizationId ?? ""}
    />
  ) : null;

  return (
    <div className="min-h-screen bg-canvas text-white md:flex">
      <aside className="hidden w-[248px] shrink-0 border-r border-line bg-[#0d0d10] px-4 py-6 md:flex md:flex-col">
        <Link href="/" className="mb-10 flex items-center gap-3 px-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-sm font-black text-white shadow-glow">O</span>
          <span><span className="block text-[15px] font-bold tracking-tight">orderflow</span><span className="block text-[10px] tracking-[.18em] text-zinc-500">BUSINESS OS</span></span>
        </Link>
        <div className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[.18em] text-zinc-600">{t("common.workspace")}</div>
        <nav className="space-y-1">
          {items.map(({key,href,icon:Icon}) => (
            <Link key={key} href={href} className="group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] text-zinc-400 transition hover:bg-white/[.045] hover:text-white">
              <Icon size={17} strokeWidth={1.8}/><span>{t(`nav.${key}`)}</span>
            </Link>
          ))}
        </nav>
        <div className="mt-8 border-t border-line pt-5">
          <Link href="/settings" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] text-zinc-400 transition hover:bg-white/[.045] hover:text-white"><Settings size={17}/>{t("nav.settings")}</Link>
        </div>
        <div className="mt-auto rounded-2xl border border-line bg-white/[.025] p-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-zinc-200"><LifeBuoy size={15}/> {t("common.help")}</div>
          <p className="text-[11px] leading-5 text-zinc-500">{t("common.helpTagline")}</p>
        </div>
      </aside>
      <main className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-line bg-canvas/85 px-5 backdrop-blur-xl md:px-9">
          <div className="flex items-center gap-3 md:hidden"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent font-bold">O</span><span className="font-semibold">orderflow</span></div>
          <div className="hidden items-center gap-2 text-xs text-zinc-500 md:flex"><Command size={14}/> <span>{t("common.workspace")}</span><span className="text-zinc-700">/</span><span className="text-zinc-300">Overview</span></div>
          <div className="flex items-center gap-2">
            <button className="hidden items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs text-zinc-500 transition hover:text-white sm:flex"><Search size={14}/>{t("common.search")}<kbd className="ml-5 rounded border border-line px-1.5 py-0.5 text-[10px]">⌘ K</kbd></button>
            {workspaceSwitcher}
            <Link href="/notifications" aria-label={t("common.notifications")} className="rounded-lg border border-line p-2 text-zinc-400 hover:text-white"><Bell size={16}/></Link>
            {workspaceContext?.session && <SignOutButton locale={locale}/>}
            {!workspaceContext?.session && <>
              <Link href="/login" className="hidden rounded-lg border border-line px-3 py-2 text-xs text-zinc-300 transition hover:border-accent/50 hover:text-white sm:inline-flex">{t("common.signIn")}</Link>
              <Link href="/register" className="hidden rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-white transition hover:bg-accent/90 sm:inline-flex">{t("common.getStarted")}</Link>
            </>}
            <LanguageSwitcher/>
          </div>
        </header>
        <nav aria-label="Primary navigation" className="flex gap-1 overflow-x-auto border-b border-line bg-[#0d0d10] px-3 py-2 md:hidden">
          {items.map(({key,href,icon:Icon}) => <Link key={key} href={href} className="flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-[11px] text-zinc-400 hover:bg-white/[.05] hover:text-white"><Icon size={14}/>{t(`nav.${key}`)}</Link>)}
          <Link href="/settings" className="flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-[11px] text-zinc-400 hover:bg-white/[.05] hover:text-white"><Settings size={14}/>{t("nav.settings")}</Link>
        </nav>
        {workspaceContext && <div className="border-b border-line bg-[#0d0d10] px-4 py-2 md:hidden"><WorkspaceSwitcher locale={locale} memberships={workspaceContext.memberships} activeOrganizationId={workspaceContext.activeMembership?.organizationId ?? ""} mobile/></div>}
        {workspaceContext?.activeMembership ? <div className="border-b border-emerald-500/15 bg-emerald-500/[.045] px-5 py-2 text-center text-[10px] font-semibold tracking-[.12em] text-emerald-300 md:px-9">{t("common.live")} <span className="ml-2 font-normal tracking-normal text-zinc-500">— {workspaceContext.activeMembership.organization.name}</span></div> : <div className="border-b border-accent/15 bg-accent/[.055] px-5 py-2 text-center text-[10px] font-semibold tracking-[.12em] text-violet-200 md:px-9">{t("common.demo")} <span className="ml-2 font-normal tracking-normal text-zinc-500">— {workspaceContext?.session ? t("common.workspaceRequired") : t("dashboard.noLive")}</span></div>}
        <div className="mx-auto max-w-[1440px] px-5 py-8 md:px-9 md:py-10">{children}</div>
      </main>
    </div>
  );
}
