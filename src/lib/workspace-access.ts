import {getWorkspaceContext} from "@/lib/workspace-context";
import {requireWorkspaceRole} from "@/lib/tenant";
import {hasMinimumRole, type WorkspaceRole} from "@/lib/access-control";
export {parseMinorUnits} from "@/lib/money";

export async function getActiveWorkspace(minimumRole: WorkspaceRole = "VIEWER") {
  const context = await getWorkspaceContext();
  const membership = context?.activeMembership;
  if (!context || !membership) return null;
  if (!hasMinimumRole(membership.role, minimumRole)) return null;
  return {session: context.session, membership, organization: membership.organization};
}

export async function getWorkspaceForOrganization(organizationId: string, minimumRole: WorkspaceRole = "VIEWER") {
  if (!organizationId || organizationId.length > 128) return null;
  try {
    const result = await requireWorkspaceRole(organizationId, minimumRole);
    return {session: result.session, membership: result.membership, organization: result.organization};
  } catch (error) {
    if (error instanceof Error && (error.message === "UNAUTHORIZED" || error.message === "FORBIDDEN")) return null;
    throw error;
  }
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
