import {getTranslations, getLocale} from "next-intl/server";
import {Globe2, Wallet, Clock3, Building2} from "lucide-react";
import {PageHeading} from "@/components/page-heading";
import {getActiveWorkspace} from "@/lib/workspace-access";

export default async function SettingsPage() {
  const [t, locale, workspace] = await Promise.all([getTranslations(), getLocale(), getActiveWorkspace("VIEWER")]);
  const ru=locale==="ru";
  const rows=[
    {label:t("settings.workspace"),value:workspace?.organization.name??"—",icon:Building2},
    {label:t("settings.locale"),value:workspace?.organization.locale==="ru"?"Русский":"English",icon:Globe2},
    {label:t("settings.currency"),value:workspace?.organization.currency??"—",icon:Wallet},
    {label:t("settings.timezone"),value:workspace?.organization.timezone??"—",icon:Clock3}
  ];
  return <><PageHeading title={t("settings.title")} subtitle={t("settings.subtitle")}/><section className="surface max-w-3xl rounded-2xl p-5 md:p-7"><h2 className="mb-5 text-sm font-semibold">{t("settings.workspace")}</h2>{rows.map(({label,value,icon:Icon})=><div key={label} className="flex items-center justify-between gap-4 border-t border-line py-4 first:border-0"><span className="flex items-center gap-3 text-xs text-zinc-400"><Icon size={16}/>{label}</span><span className="text-xs text-zinc-200">{value}</span></div>)}<p className="mt-4 rounded-xl bg-white/[.035] p-3 text-xs text-zinc-500">{ru?"Настройки отображаются из текущего рабочего пространства. Изменение этих параметров появится в следующей версии.":"Values are read from the active workspace. Editing these settings will be available in a later release."}</p></section></>;
}
