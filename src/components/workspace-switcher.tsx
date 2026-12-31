import Link from "next/link";
import {switchWorkspace} from "@/app/actions/workspaces";

type WorkspaceOption = {
  organizationId: string;
  organization: {name: string};
};

export function WorkspaceSwitcher({
  locale,
  memberships,
  activeOrganizationId,
  mobile = false
}: {
  locale: string;
  memberships: WorkspaceOption[];
  activeOrganizationId: string;
  mobile?: boolean;
}) {
  const ru = locale === "ru";

  if (memberships.length === 0) {
    return (
      <Link
        href={`/${locale}/workspaces/new`}
        className={mobile ? "inline-flex rounded-lg border border-line px-3 py-2 text-xs text-zinc-300 transition hover:border-accent/50 hover:text-white" : "hidden rounded-lg border border-line px-3 py-2 text-xs text-zinc-300 transition hover:border-accent/50 hover:text-white sm:inline-flex"}
      >
        {ru ? "Создать компанию" : "Create workspace"}
      </Link>
    );
  }

  return (
    <form action={switchWorkspace} className={mobile ? "flex w-full items-center gap-2" : "hidden items-center gap-2 sm:flex"}>
      <input type="hidden" name="locale" value={locale}/>
      <label htmlFor={mobile ? "active-workspace-mobile" : "active-workspace"} className="sr-only">
        {ru ? "Активная компания" : "Active workspace"}
      </label>
      <select
        id={mobile ? "active-workspace-mobile" : "active-workspace"}
        name="organizationId"
        defaultValue={activeOrganizationId}
        className={mobile ? "min-w-0 flex-1 rounded-lg border border-line bg-[#111114] px-2.5 py-2 text-xs text-zinc-300 outline-none focus:border-accent" : "max-w-[180px] rounded-lg border border-line bg-[#111114] px-2.5 py-2 text-xs text-zinc-300 outline-none focus:border-accent"}
      >
        {memberships.map((membership) => (
          <option key={membership.organizationId} value={membership.organizationId}>
            {membership.organization.name}
          </option>
        ))}
      </select>
      <button
        type="submit"
        className="rounded-lg border border-line px-2.5 py-2 text-xs text-zinc-400 transition hover:border-accent/50 hover:text-white"
      >
        {ru ? "Открыть" : "Switch"}
      </button>
    </form>
  );
}
