import {headers} from "next/headers";
import {auth} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {hasMinimumRole, type WorkspaceRole} from "@/lib/access-control";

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

export async function requireWorkspaceRole(
  organizationId: string,
  minimumRole: WorkspaceRole
) {
  const result = await requireMembership(organizationId);
  if (!hasMinimumRole(result.membership.role, minimumRole)) {
    throw new Error("FORBIDDEN");
  }
  return result;
}
