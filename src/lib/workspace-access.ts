import {getWorkspaceContext} from "@/lib/workspace-context";

const roleRank = {VIEWER: 0, MANAGER: 1, ADMIN: 2, OWNER: 3} as const;
export type WorkspaceRole = keyof typeof roleRank;

export async function getActiveWorkspace(minimumRole: WorkspaceRole = "VIEWER") {
  const context = await getWorkspaceContext();
  const membership = context?.activeMembership;
  if (!context || !membership) return null;
  if (roleRank[membership.role] < roleRank[minimumRole]) return null;
  return {session: context.session, membership, organization: membership.organization};
}

export function getLocaleValue(value: FormDataEntryValue | null) {
  return value === "ru" ? "ru" : "en";
}

export function parseMinorUnits(value: FormDataEntryValue | null) {
  const raw = String(value ?? "").trim();
  if (!/^(?:0|[1-9]\\d{0,7})(?:\\.\\d{1,2})?$/.test(raw)) return null;
  const [whole, fraction = ""] = raw.split(".");
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(amount) ? amount : null;
}

export function formatMoney(amount: number, currency: string, locale: string) {
  return new Intl.NumberFormat(locale === "ru" ? "ru-RU" : "en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(amount / 100);
}
