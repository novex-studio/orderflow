import {Prisma} from "@prisma/client";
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

function auditData(input: AuditInput): Prisma.AuditLogCreateInput {
  return {
    organization: {connect: {id: input.organizationId}},
    actorUserId: input.actor.id,
    actorName: input.actor.name ?? null,
    actorEmail: input.actor.email ?? null,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    summary: input.summary,
    metadata: input.metadata ?? undefined
  };
}

export async function writeAuditLog(input: AuditInput) {
  await prisma.auditLog.create({data: auditData(input)});
}

export async function writeAuditLogInTransaction(tx: Prisma.TransactionClient, input: AuditInput) {
  await tx.auditLog.create({data: auditData(input)});
}