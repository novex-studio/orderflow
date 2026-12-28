"use server";

import {createHash, randomBytes} from "node:crypto";
import {prisma} from "@/lib/prisma";
import {getWorkspaceForOrganization} from "@/lib/workspace-access";

export async function createTelegramStaffLink(organizationId: string) {
  const workspace = await getWorkspaceForOrganization(organizationId, "MANAGER");
  if (!workspace) return {ok: false as const, error: "UNAUTHENTICATED"};
  const token = randomBytes(24).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
  await prisma.verification.create({
    data: {
      identifier: `telegram_staff_link:${tokenHash}`,
      value: JSON.stringify({
        organizationId: workspace.organization.id,
        membershipId: workspace.membership.id
      }),
      expiresAt
    }
  });
  return {ok: true as const, command: `/link ${token}`, expiresAt: expiresAt.toISOString()};
}
