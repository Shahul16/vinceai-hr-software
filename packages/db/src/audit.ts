import type { Prisma } from "@prisma/client";
import { currentActiveTx, tenantClient, type TenantContext } from "./tenancy";

/**
 * Audit log. Insert-only at the database level — the migration revokes
 * UPDATE and DELETE from `vw_app` and enforces a BEFORE UPDATE OR DELETE trigger,
 * so a bug cannot rewrite history even if it tries.
 */
export async function recordAudit(args: {
  ctx: TenantContext;
  tx?: Prisma.TransactionClient;
  employerId?: string;
  action: string;
  entityType: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
  actorIp?: string;
}): Promise<void> {
  const client = args.tx ?? currentActiveTx() ?? tenantClient(args.ctx);
  await client.auditEvent.create({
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
