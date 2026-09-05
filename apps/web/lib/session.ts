import { prisma, type TenantContext } from "@vw/db";

/**
 * Resolve the tenant context for a request.
 *
 * Replace `getUserIdFromRequest` with the real Auth.js session lookup when
 * wiring auth (ticket VW-007). Everything downstream already depends on this
 * shape, so the swap is local.
 */
export async function getTenantContext(userId: string, organisationId?: string): Promise<TenantContext> {
  const memberships = await prisma.membership.findMany({
    where: { userId, ...(organisationId ? { organisationId } : {}) },
    select: { organisationId: true, employerId: true, role: true }
  });

  const first = memberships[0];
  if (!first) throw new Error("User has no organisation membership");

  const orgId = organisationId ?? first.organisationId;
  const inOrg = memberships.filter((m) => m.organisationId === orgId);

  // A membership with employerId === null grants the whole organisation.
  const orgWide = inOrg.some((m) => m.employerId === null);
  const employerIds = orgWide
    ? []
    : inOrg.map((m) => m.employerId).filter((x): x is string => x !== null);

  return {
    userId,
    organisationId: orgId,
    employerIds,
    role: inOrg.find((m) => m.employerId === null)?.role ?? first.role
  };
}

export function canApprove(role: string): boolean {
  return role === "owner" || role === "admin" || role === "approver";
}
export function canEdit(role: string): boolean {
  return role === "owner" || role === "admin" || role === "payroll_operator";
}
