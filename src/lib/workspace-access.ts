import {getWorkspaceContext} from "@/lib/workspace-context";
import {hasMinimumRole, type WorkspaceRole} from "@/lib/access-control";
import {parseMinorUnits} from "@/lib/money";
export {parseMinorUnits} from "@/lib/money";

export async function getActiveWorkspace(minimumRole: WorkspaceRole = "VIEWER") {
  const context = await getWorkspaceContext();
  const membership = context?.activeMembership;
  if (!context || !membership) return null;
  if (!hasMinimumRole(membership.role, minimumRole)) return null;
  return {session: context.session, membership, organization: membership.organization};
}

export function getLocaleValue(value: FormDataEntryValue | null) {
  return value === "ru" ? "ru" : "en";
}

export function formatMoney(amount: number, currency: string, locale: string) {
  return new Intl.NumberFormat(locale === "ru" ? "ru-RU" : "en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(amount / 100);
}
