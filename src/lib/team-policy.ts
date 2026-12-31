import type {WorkspaceRole} from "@/lib/access-control";

export function canInviteRole(actorRole: WorkspaceRole, invitedRole: "ADMIN" | "MANAGER" | "VIEWER") {
  return invitedRole !== "ADMIN" || actorRole === "OWNER";
}

export function canChangeMemberRole(
  actorRole: WorkspaceRole,
  actorMembershipId: string,
  targetRole: WorkspaceRole,
  targetMembershipId: string,
  nextRole: "ADMIN" | "MANAGER" | "VIEWER"
) {
  if (targetRole === "OWNER" || targetMembershipId === actorMembershipId) return false;
  if (nextRole === "ADMIN" && actorRole !== "OWNER") return false;
  if (actorRole !== "OWNER" && targetRole === "ADMIN") return false;
  return true;
}

export function canRemoveMember(
  actorRole: WorkspaceRole,
  actorMembershipId: string,
  targetRole: WorkspaceRole,
  targetMembershipId: string
) {
  if (targetRole === "OWNER" || targetMembershipId === actorMembershipId) return false;
  if (actorRole !== "OWNER" && targetRole === "ADMIN") return false;
  return true;
}

export function canManageInvitation(actorRole: WorkspaceRole, invitationRole: WorkspaceRole) {
  if (invitationRole === "OWNER") return false;
  return invitationRole !== "ADMIN" || actorRole === "OWNER";
}
