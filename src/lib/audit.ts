import {prisma} from "@/lib/prisma";

type AuditInput = {
  organizationId: string;
  actor: {id: string; name?: string | null; email?: string | null};
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  metadata?: Record<string, string | number | boolean | null>;
};

export async function writeAuditLog(input: AuditInput) {
  await prisma.auditLog.create({
    data: {
      organizationId: input.organizationId,
      actorUserId: input.actor.id,
      actorName: input.actor.name ?? null,
      actorEmail: input.actor.email ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      summary: input.summary,
      metadata: input.metadata ?? undefined
    }
  });
}