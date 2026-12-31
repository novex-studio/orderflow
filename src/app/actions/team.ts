"use server";

import {createHash, randomBytes} from "node:crypto";
import {revalidatePath} from "next/cache";
import {cookies} from "next/headers";
import {z} from "zod";
import {Prisma} from "@prisma/client";
import {prisma} from "@/lib/prisma";
import {getWorkspaceForOrganization, getLocaleValue} from "@/lib/workspace-access";
import {getCurrentSession} from "@/lib/tenant";
import {isEmailConfigured, sendEmail} from "@/lib/email";
import {isValidInvitationToken} from "@/lib/invitation-token";
import {canChangeMemberRole, canInviteRole, canManageInvitation, canRemoveMember} from "@/lib/team-policy";
import {hasMinimumRole} from "@/lib/access-control";
import {evaluateInvitationAcceptance} from "@/lib/invitation-policy";
import {ACTIVE_WORKSPACE_COOKIE} from "@/lib/workspace-context";
import {consumeRateLimit} from "@/lib/action-rate-limit";

const inviteSchema = z.object({
  email: z.string().trim().email().max(254),
  role: z.enum(["ADMIN", "MANAGER", "VIEWER"])
});
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createInvitation(input: unknown, localeValue: string, organizationId: string) {
  const locale = localeValue === "ru" ? "ru" : "en";
  const workspace = await getWorkspaceForOrganization(organizationId, "ADMIN");
  if (!workspace) return {ok: false as const, error: "FORBIDDEN"};
  const parsed = inviteSchema.safeParse(input);
  if (!parsed.success) return {ok: false as const, error: "INVALID_INPUT"};
  if (!canInviteRole(workspace.membership.role, parsed.data.role)) {
    return {ok: false as const, error: "ROLE_FORBIDDEN"};
  }
  const allowedByUser = await consumeRateLimit(`invite:user:${workspace.session.user.id}`, 5, 3600);
  const allowedByWorkspace = await consumeRateLimit(`invite:workspace:${workspace.organization.id}`, 30, 3600);
  if (!allowedByUser || !allowedByWorkspace) return {ok: false as const, error: "RATE_LIMITED"};
  const email = parsed.data.email.toLowerCase();
  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const result = await prisma.$transaction(async tx => {
    // Serialize invitations for the same workspace/email pair to prevent concurrent duplicates.
    const invitationLockKey = `invitation:${workspace.organization.id}:${email}`;
    await tx.$queryRaw(Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${invitationLockKey}, 0))::text AS locked`);
    const actor = await tx.membership.findFirst({
      where: {id: workspace.membership.id, organizationId: workspace.organization.id, userId: workspace.session.user.id}
    });
    if (!actor || !hasMinimumRole(actor.role, "ADMIN") || !canInviteRole(actor.role, parsed.data.role)) {
      return {error: "FORBIDDEN" as const};
    }
    const existingUser = await tx.user.findUnique({where: {email}, select: {id: true}});
    if (existingUser) {
      const member = await tx.membership.findUnique({
        where: {organizationId_userId: {organizationId: workspace.organization.id, userId: existingUser.id}}
      });
      if (member) return {error: "ALREADY_MEMBER" as const};
    }
    const pending = await tx.invitation.findFirst({
      where: {organizationId: workspace.organization.id, email, acceptedAt: null, expiresAt: {gt: new Date()}}
    });
    if (pending && !canManageInvitation(actor.role, pending.role)) {
      return {error: "ROLE_FORBIDDEN" as const};
    }
    const invitation = pending
      ? await tx.invitation.update({
          where: {id: pending.id},
          data: {role: parsed.data.role, tokenHash, expiresAt, invitedByUserId: workspace.session.user.id}
        })
      : await tx.invitation.create({
          data: {organizationId: workspace.organization.id, email, role: parsed.data.role, tokenHash, expiresAt, invitedByUserId: workspace.session.user.id}
        });
    await tx.auditLog.create({data: {
      organizationId: workspace.organization.id,
      actorUserId: workspace.session.user.id,
      actorName: workspace.session.user.name,
      actorEmail: workspace.session.user.email,
      action: "INVITATION_CREATED",
      entityType: "INVITATION",
      entityId: invitation.id,
      summary: `Invited ${email} as ${parsed.data.role}`,
      metadata: {role: parsed.data.role}
    }});
    return {invitation};
  });
  if ("error" in result) return {ok: false as const, error: result.error};
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.BETTER_AUTH_URL || "http://localhost:3000";
  const inviteUrl = `${baseUrl.replace(/\/$/, "")}/${locale}/invite/${token}`;
  let emailSent = false;
  if (isEmailConfigured()) {
    try {
      await sendEmail({
        to: email,
        subject: `Invitation to ${workspace.organization.name} on OrderFlow`,
        text: `You have been invited to join ${workspace.organization.name} as ${parsed.data.role}.\n\nAccept the invitation within seven days:\n${inviteUrl}\n\nIf you were not expecting this invitation, you can ignore this email.`
      });
      emailSent = true;
    } catch {
      emailSent = false;
    }
  }
  revalidatePath(`/${locale}/team`);
  return {ok: true as const, inviteUrl, emailSent, expiresAt: expiresAt.toISOString()};
}

export async function updateMemberRole(formData: FormData) {
  const locale = getLocaleValue(formData.get("locale"));
  const workspace = await getWorkspaceForOrganization(String(formData.get("organizationId") ?? ""), "ADMIN");
  if (!workspace) return;
  const id = String(formData.get("membershipId") ?? "");
  const roleValue = String(formData.get("role") ?? "");
  if (!id || !["ADMIN", "MANAGER", "VIEWER"].includes(roleValue)) return;
  const role = roleValue as "ADMIN" | "MANAGER" | "VIEWER";
  const changed = await prisma.$transaction(async tx => {
    const actor = await tx.membership.findFirst({
      where: {id: workspace.membership.id, organizationId: workspace.organization.id, userId: workspace.session.user.id}
    });
    const target = await tx.membership.findFirst({
      where: {id, organizationId: workspace.organization.id},
      include: {user: true}
    });
    if (!actor || !target || !hasMinimumRole(actor.role, "ADMIN")) return false;
    if (!canChangeMemberRole(actor.role, actor.id, target.role, target.id, role)) return false;
    const updated = await tx.membership.updateMany({
      where: {id, organizationId: workspace.organization.id, role: target.role},
      data: {role}
    });
    if (updated.count !== 1) return false;
    await tx.auditLog.create({data: {
      organizationId: workspace.organization.id,
      actorUserId: workspace.session.user.id,
      actorName: workspace.session.user.name,
      actorEmail: workspace.session.user.email,
      action: "MEMBER_ROLE_CHANGED",
      entityType: "MEMBERSHIP",
      entityId: id,
      summary: `Changed ${target.user.email} role from ${target.role} to ${role}`,
      metadata: {from: target.role, to: role}
    }});
    return true;
  });
  if (!changed) return;
  revalidatePath(`/${locale}/team`);
}

export async function removeMember(formData: FormData) {
  const locale = getLocaleValue(formData.get("locale"));
  const workspace = await getWorkspaceForOrganization(String(formData.get("organizationId") ?? ""), "ADMIN");
  if (!workspace) return;
  const id = String(formData.get("membershipId") ?? "");
  if (!id) return;
  const removed = await prisma.$transaction(async tx => {
    const actor = await tx.membership.findFirst({
      where: {id: workspace.membership.id, organizationId: workspace.organization.id, userId: workspace.session.user.id}
    });
    const target = await tx.membership.findFirst({
      where: {id, organizationId: workspace.organization.id},
      include: {user: true}
    });
    if (!actor || !target || !hasMinimumRole(actor.role, "ADMIN")) return false;
    if (!canRemoveMember(actor.role, actor.id, target.role, target.id)) return false;
    const attributedEvents = await tx.orderEvent.findMany({
      where: {organizationId: workspace.organization.id, actorMembershipId: id},
      select: {id: true, payload: true}
    });
    for (const event of attributedEvents) {
      const existingPayload = event.payload && typeof event.payload === "object" && !Array.isArray(event.payload)
        ? event.payload as Prisma.JsonObject
        : {};
      await tx.orderEvent.update({
        where: {id: event.id},
        data: {
          actorMembershipId: null,
          payload: {
            ...existingPayload,
            actorSnapshot: {name: target.user.name, email: target.user.email}
          } as Prisma.InputJsonValue
        }
      });
    }
    await tx.telegramIdentity.deleteMany({where: {organizationId: workspace.organization.id, membershipId: id}});
    await tx.notification.deleteMany({where: {organizationId: workspace.organization.id, recipientMembershipId: id}});
    const result = await tx.membership.deleteMany({where: {id, organizationId: workspace.organization.id, role: target.role}});
    if (result.count !== 1) throw new Error("MEMBERSHIP_CHANGED");
    await tx.invitation.deleteMany({
      where: {organizationId: workspace.organization.id, invitedByUserId: target.userId, acceptedAt: null}
    });
    await tx.auditLog.create({data: {
      organizationId: workspace.organization.id, actorUserId: workspace.session.user.id,
      actorName: workspace.session.user.name, actorEmail: workspace.session.user.email,
      action: "MEMBER_REMOVED", entityType: "MEMBERSHIP", entityId: id,
      summary: `Removed ${target.user.email} from workspace`
    }});
    return true;
  });
  if (!removed) return;
  revalidatePath(`/${locale}/team`);
}

export async function acceptInvitation(token: string) {
  if (!isValidInvitationToken(token)) return {ok: false as const, error: "INVALID"};
  const session = await getCurrentSession();
  if (!session) return {ok: false as const, error: "UNAUTHENTICATED"};
  const tokenHash = hashToken(token);
  const invitation = await prisma.invitation.findUnique({where: {tokenHash}, include: {organization: true}});
  if (!invitation) return {ok: false as const, error: "EXPIRED"};
  const existing = await prisma.membership.findUnique({where: {organizationId_userId: {organizationId: invitation.organizationId, userId: session.user.id}}});
  const decision = evaluateInvitationAcceptance({
    acceptedAt: invitation.acceptedAt,
    expiresAt: invitation.expiresAt,
    // Preview invitations are shared manually by link, so email-provider verification is not required there.
    // The invitation token and exact account-email match are still enforced by the policy.
    emailVerified: session.user.emailVerified || process.env.VERCEL_ENV === "preview",
    invitationEmail: invitation.email,
    sessionEmail: session.user.email,
    alreadyMember: Boolean(existing)
  });
  if (decision !== "ACCEPT") return {ok: false as const, error: decision};
  try {
    await prisma.$transaction(async tx => {
      const inviter = await tx.membership.findFirst({
        where: {organizationId: invitation.organizationId, userId: invitation.invitedByUserId}
      });
      if (!inviter || !hasMinimumRole(inviter.role, "ADMIN") || !canManageInvitation(inviter.role, invitation.role)) {
        throw new Error("INVITER_NO_LONGER_AUTHORIZED");
      }
      const claimed = await tx.invitation.updateMany({where: {id: invitation.id, tokenHash, acceptedAt: null, expiresAt: {gt: new Date()}}, data: {acceptedAt: new Date(), acceptedByUserId: session.user.id}});
      if (claimed.count !== 1) throw new Error("INVITATION_USED");
      await tx.membership.create({data: {organizationId: invitation.organizationId, userId: session.user.id, role: invitation.role}});
      await tx.auditLog.create({data: {
        organizationId: invitation.organizationId, actorUserId: session.user.id,
        actorName: session.user.name, actorEmail: session.user.email,
        action: "INVITATION_ACCEPTED", entityType: "MEMBERSHIP",
        summary: `${session.user.email} joined as ${invitation.role}`
      }});
    });
  } catch (error) {
    if (error instanceof Error && error.message === "INVITER_NO_LONGER_AUTHORIZED") return {ok: false as const, error: "EXPIRED"};
    if (error instanceof Error && error.message === "INVITATION_USED") {
      return {ok: false as const, error: "ALREADY_USED"};
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return {ok: false as const, error: "ALREADY_MEMBER"};
    }
    throw error;
  }
  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_WORKSPACE_COOKIE, invitation.organizationId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30
  });
  revalidatePath(`/en/team`);
  revalidatePath(`/ru/team`);
  revalidatePath(`/en`);
  revalidatePath(`/ru`);
  return {ok: true as const, organizationName: invitation.organization.name};
}

export async function revokeInvitation(formData: FormData) {
  const locale = getLocaleValue(formData.get("locale"));
  const workspace = await getWorkspaceForOrganization(String(formData.get("organizationId") ?? ""), "ADMIN");
  if (!workspace) return;
  const id = String(formData.get("invitationId") ?? "");
  const revoked = await prisma.$transaction(async tx => {
    const actor = await tx.membership.findFirst({
      where: {id: workspace.membership.id, organizationId: workspace.organization.id, userId: workspace.session.user.id}
    });
    if (!actor || !hasMinimumRole(actor.role, "ADMIN")) return false;
    const invitation = await tx.invitation.findFirst({
      where: {id, organizationId: workspace.organization.id, acceptedAt: null}
    });
    if (!invitation) return false;
    if (!canManageInvitation(actor.role, invitation.role)) return false;
    const result = await tx.invitation.deleteMany({
      where: {id: invitation.id, organizationId: workspace.organization.id, acceptedAt: null}
    });
    if (result.count !== 1) return false;
    await tx.auditLog.create({data: {
      organizationId: workspace.organization.id,
      actorUserId: workspace.session.user.id,
      actorName: workspace.session.user.name,
      actorEmail: workspace.session.user.email,
      action: "INVITATION_REVOKED",
      entityType: "INVITATION",
      entityId: id,
      summary: `Revoked invitation for ${invitation.email}`
    }});
    return true;
  });
  if (!revoked) return;
  revalidatePath(`/${locale}/team`);
}
