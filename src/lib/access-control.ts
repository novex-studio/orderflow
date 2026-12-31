export const roleRank = {VIEWER: 0, MANAGER: 1, ADMIN: 2, OWNER: 3} as const;

export type WorkspaceRole = keyof typeof roleRank;

export function hasMinimumRole(actualRole: WorkspaceRole, minimumRole: WorkspaceRole): boolean {
  const actual = roleRank[actualRole];
  const required = roleRank[minimumRole];
  return actual !== undefined && required !== undefined && actual >= required;
}
