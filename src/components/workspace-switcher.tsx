import Link from "next/link";
import {switchWorkspace} from "@/app/actions/workspaces";

type WorkspaceOption = {
  organizationId: string;
  organization: {name: string};
};

export function WorkspaceSwitcher({
  locale,
  memberships,
  activeOrganizationId
}: {
  locale: string;
  memberships: WorkspaceOption[];
  activeOrganizationId: string;
}) {
  const ru = locale === "ru";

  if (memberships.length === 0) {
    return (
      <Link
        href={`/${locale}/workspaces/new`}
        className="hidden rounded-lg border border-line px-3 py-2 text-xs text-zinc-300 transition hover:border-accent/50 hover:text-white sm:inline-flex"
      >
        {ru ? "Создать компанию" : "Create workspace"}
      </Link>
    );
  }

  return (
    <form action={switchWorkspace} className="hidden items-center gap-2 sm:flex">
      <input type="hidden" name="locale" value={locale}/>
      <label htmlFor="active-workspace" className="sr-only">
        {ru ? "Активная компания" : "Active workspace"}
      </label>
      <select
        id="active-workspace"
        name="organizationId"
        defaultValue={activeOrganizationId}
        className="max-w-[180px] rounded-lg border border-line bg-[#111114] px-2.5 py-2 text-xs text-zinc-300 outline-none focus:border-accent"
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
