import { prisma, type TenantContext } from "@vw/db";

/**
 * Resolve the tenant context for an authenticated user.
 *
 * Callers should not use this directly — go through `currentContext()` in
 * lib/auth-context.ts, which resolves the session cookie first and enforces
 * the MFA requirement for privileged roles.
 */
export async function getTenantContext(userId: string, organisationId?: string): Promise<TenantContext> {
  // Explicitly typed rather than relying on Prisma's inference: the app must
  // typecheck identically whether or not codegen has run on the deploy host.
  type MembershipRow = { organisationId: string; employerId: string | null; role: string };

  const memberships: MembershipRow[] = await prisma.membership.findMany({
    where: { userId, ...(organisationId ? { organisationId } : {}) },
    select: { organisationId: true, employerId: true, role: true }
  });

  const first = memberships[0];
  if (!first) throw new Error("User has no organisation membership");

  const orgId = organisationId ?? first.organisationId;
  const inOrg = memberships.filter((m: MembershipRow) => m.organisationId === orgId);
  if (inOrg.length === 0) throw new Error("User has no membership in this organisation");

  // A membership with employerId === null grants the whole organisation.
  const orgWide = inOrg.some((m: MembershipRow) => m.employerId === null);
  const employerIds = orgWide
    ? []
    : inOrg.map((m: MembershipRow) => m.employerId).filter((x): x is string => x !== null);

  return {
    userId,
    organisationId: orgId,
    employerIds,
    role: inOrg.find((m: MembershipRow) => m.employerId === null)?.role ?? inOrg[0]!.role
  };
}

export function canApprove(role: string): boolean {
  return role === "owner" || role === "admin" || role === "approver";
}
export function canEdit(role: string): boolean {
  return role === "owner" || role === "admin" || role === "payroll_operator";
}
