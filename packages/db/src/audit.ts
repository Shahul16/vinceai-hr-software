import { prisma } from "./index.js";
import type { TenantContext } from "./tenancy.js";

/**
 * Audit log. Insert-only at the database level — the migration revokes
 * UPDATE and DELETE from the application role, so a bug cannot rewrite
 * history even if it tries.
 */
export async function recordAudit(args: {
  ctx: TenantContext;
  employerId?: string;
  action: string;
  entityType: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
  actorIp?: string;
}): Promise<void> {
  await prisma.auditEvent.create({
    data: {
      organisationId: args.ctx.organisationId,
      employerId: args.employerId ?? null,
      actorUserId: args.ctx.userId,
      actorIp: args.actorIp ?? null,
      action: args.action,
      entityType: args.entityType,
      entityId: args.entityId,
      before: (args.before ?? null) as never,
      after: (args.after ?? null) as never
    }
  });
}
