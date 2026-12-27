import {headers} from "next/headers";
import {auth} from "@/lib/auth";
import {prisma} from "@/lib/prisma";

export async function getCurrentSession() {
  return auth.api.getSession({headers: await headers()});
}

export async function requireMembership(organizationId: string) {
  const session = await getCurrentSession();
  if (!session) throw new Error("UNAUTHORIZED");

  const membership = await prisma.membership.findUnique({
    where: {
      organizationId_userId: {
        organizationId,
        userId: session.user.id
      }
    },
    include: {organization: true}
  });

  if (!membership) throw new Error("FORBIDDEN");
  return {session, membership, organization: membership.organization};
}

const roleRank = {VIEWER: 0, MANAGER: 1, ADMIN: 2, OWNER: 3} as const;
export type WorkspaceRole = keyof typeof roleRank;

export async function requireWorkspaceRole(
  organizationId: string,
  minimumRole: WorkspaceRole
) {
  const result = await requireMembership(organizationId);
  if (roleRank[result.membership.role] < roleRank[minimumRole]) {
    throw new Error("FORBIDDEN");
  }
  return result;
}
