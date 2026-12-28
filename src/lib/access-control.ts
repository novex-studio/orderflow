export const roleRank = {VIEWER: 0, MANAGER: 1, ADMIN: 2, OWNER: 3} as const;

export type WorkspaceRole = keyof typeof roleRank;

export function hasMinimumRole(actualRole: WorkspaceRole, minimumRole: WorkspaceRole): boolean {
  return roleRank[actualRole] >= roleRank[minimumRole];
}
