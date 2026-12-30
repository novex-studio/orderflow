import {getTranslations, getLocale} from "next-intl/server";
import {PageHeading} from "@/components/page-heading";
import {OrganizationSettingsForm} from "@/components/organization-settings-form";
import {getActiveWorkspace} from "@/lib/workspace-access";

export default async function SettingsPage() {
  const [t, locale, workspace, adminWorkspace] = await Promise.all([
    getTranslations(),
    getLocale(),
    getActiveWorkspace("VIEWER"),
    getActiveWorkspace("ADMIN")
  ]);
  const organization = workspace?.organization;
  return (
    <>
      <PageHeading title={t("settings.title")} subtitle={t("settings.subtitle")}/>
      {organization ? (
        <OrganizationSettingsForm
          locale={locale}
          currency={organization.currency}
          timezone={organization.timezone}
          canEdit={Boolean(adminWorkspace)}
        />
      ) : (
        <section className="surface max-w-3xl rounded-2xl p-5 text-sm text-zinc-400">
          {locale === "ru" ? "Сначала выберите рабочее пространство." : "Select a workspace first."}
        </section>
      )}
    </>
  );
}
