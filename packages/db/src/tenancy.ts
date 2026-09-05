import type { PrismaClient } from "@prisma/client";
import { prisma } from "./index.js";

/**
 * TENANT SCOPING.
 *
 * Every query goes through here. The rule, from the security spec:
 * a resource outside the caller's scope returns NOT FOUND, never FORBIDDEN.
 * Returning 403 confirms the resource exists, which leaks the existence of
 * another organisation's employees to anyone who can guess an id.
 */

export interface TenantContext {
  userId: string;
  organisationId: string;
  /** Employers this user may touch. Empty = every employer in the org. */
  employerIds: string[];
  role: string;
}

export class NotFoundError extends Error {
  constructor(what: string) { super(`${what} not found`); this.name = "NotFoundError"; }
}

export function scopedEmployerFilter(ctx: TenantContext) {
  return ctx.employerIds.length > 0
    ? { organisationId: ctx.organisationId, id: { in: ctx.employerIds } }
    : { organisationId: ctx.organisationId };
}

export async function assertEmployerInScope(ctx: TenantContext, employerId: string): Promise<void> {
  const found = await prisma.employer.findFirst({
    where: { id: employerId, ...scopedEmployerFilter(ctx) },
    select: { id: true }
  });
  if (!found) throw new NotFoundError("Employer");   // deliberately not "Forbidden"
}

export async function assertEmployeeInScope(ctx: TenantContext, employeeId: string): Promise<string> {
  const found = await prisma.employee.findFirst({
    where: { id: employeeId, deletedAt: null, employer: scopedEmployerFilter(ctx) },
    select: { id: true, employerId: true }
  });
  if (!found) throw new NotFoundError("Employee");
  return found.employerId;
}

export function tenantClient(_ctx: TenantContext): PrismaClient {
  // Row Level Security is defence in depth behind this layer. The session
  // variable is set per request in the API boundary; see apps/web/lib/db.ts.
  return prisma;
}
