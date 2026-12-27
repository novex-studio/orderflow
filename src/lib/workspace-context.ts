import {cookies} from "next/headers";
import {auth, isAuthConfigured} from "@/lib/auth";
import {prisma} from "@/lib/prisma";

export const ACTIVE_WORKSPACE_COOKIE = "orderflow_workspace";

export async function getWorkspaceContext() {
  if (!isAuthConfigured()) return null;

  const session = await auth.api.getSession({headers: await (await import("next/headers")).headers()});
  if (!session) return null;

  const memberships = await prisma.membership.findMany({
    where: {userId: session.user.id},
    include: {organization: true},
    orderBy: {createdAt: "asc"}
  });

  if (memberships.length === 0) return {session, memberships, activeMembership: null};

  const cookieStore = await cookies();
  const requestedId = cookieStore.get(ACTIVE_WORKSPACE_COOKIE)?.value;
  const activeMembership =
    memberships.find((membership) => membership.organizationId === requestedId) ??
    memberships[0];

  return {session, memberships, activeMembership};
}
