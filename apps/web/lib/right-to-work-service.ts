import { recordAudit, tenantClient, withTenantContext, type Prisma, type TenantContext } from "@vw/db";
import { assessRightToWorkCheck, type RtwAssessment, type RtwInput } from "@vw/obligations";
import { assertIsoDate } from "@vw/workdays";

export type { RtwInput, RtwAssessment };

export class InvalidEvidenceReferenceError extends Error {
  constructor(message = "One or more attached evidence documents were not found in this employee's scope.") {
    super(message);
    this.name = "InvalidEvidenceReferenceError";
  }
}

/**
 * Persist a Right-to-Work check. Append-only: a correction is a NEW row
 * referencing the old one via `supersededById`.
 */
export async function recordRightToWorkCheck(args: {
  ctx: TenantContext;
  employeeId: string;
  input: RtwInput;
  supersedesId?: string;
}): Promise<{ id: string; assessment: RtwAssessment }> {
  const db = tenantClient(args.ctx);
  const employee = await db.employee.findUniqueOrThrow({
    where: { id: args.employeeId },
    select: { employerId: true, employmentStartDate: true, leavingDate: true }
  });

  const today = assertIsoDate(new Date().toISOString().slice(0, 10));
  const assessment = assessRightToWorkCheck(
    args.input,
    assertIsoDate(employee.employmentStartDate.toISOString().slice(0, 10)),
    employee.leavingDate ? assertIsoDate(employee.leavingDate.toISOString().slice(0, 10)) : null,
    today
  );

  const uniqueKeys = [...new Set(args.input.evidenceKeys.filter(Boolean))];

  const created = await withTenantContext(args.ctx, async (tx: Prisma.TransactionClient) => {
    if (uniqueKeys.length > 0) {
      const ownedDocs = await tx.documentObject.findMany({
        where: {
          organisationId: args.ctx.organisationId,
          employerId: employee.employerId,
          employeeId: args.employeeId,
          deletedAt: null,
          r2Key: { in: uniqueKeys }
        },
        select: { id: true, r2Key: true, retainUntil: true }
      });
      if (ownedDocs.length !== uniqueKeys.length) {
        throw new InvalidEvidenceReferenceError();
      }
      if (assessment.retainUntil) {
        const targetRetain = new Date(`${assessment.retainUntil}T00:00:00Z`);
        for (const doc of ownedDocs) {
          if (doc.retainUntil < targetRetain) {
            await tx.documentObject.update({
              where: { id: doc.id },
              data: { retainUntil: targetRetain }
            });
          }
        }
      }
    }

    if (args.supersedesId) {
      const previous = await tx.rightToWorkCheck.findFirst({
        where: {
          id: args.supersedesId,
          employeeId: args.employeeId,
          supersededById: null,
          employee: { employer: { organisationId: args.ctx.organisationId } }
        },
        select: { id: true }
      });
      if (!previous) throw new Error("Superseded right-to-work check is not in scope or is already superseded");
    }

    const row = await tx.rightToWorkCheck.create({
      data: {
        employeeId: args.employeeId,
        method: args.input.method,
        performedOn: new Date(`${args.input.performedOn}T00:00:00Z`),
        performedByUserId: args.ctx.userId,
        listType: args.input.listType,
        outcome: args.input.outcome,
        statusExpiresOn: args.input.statusExpiresOn ? new Date(`${args.input.statusExpiresOn}T00:00:00Z`) : null,
        shareCodeLast4: args.input.shareCodeLast4,
        excuse: assessment.excuse,
        excuseExpiresOn: assessment.excuseExpiresOn ? new Date(`${assessment.excuseExpiresOn}T00:00:00Z`) : null,
        followUpDueOn: assessment.followUpDueOn ? new Date(`${assessment.followUpDueOn}T00:00:00Z`) : null,
        retainUntil: assessment.retainUntil ? new Date(`${assessment.retainUntil}T00:00:00Z`) : null,
        evidenceKeys: uniqueKeys
      }
    });

    if (args.supersedesId) {
      await tx.rightToWorkCheck.update({
        where: { id: args.supersedesId },
        data: { supersededById: row.id }
      });
    }

    if (assessment.excuse !== "none") {
      await tx.obligation.updateMany({
        where: { employeeId: args.employeeId, ruleId: "RTW-BEFORE-START", status: { in: ["open", "in_progress"] } },
        data: { status: "discharged", dischargedOn: new Date(), dischargedByUserId: args.ctx.userId }
      });
    }

    await recordAudit({
      ctx: args.ctx,
      tx,
      employerId: employee.employerId,
      action: "rtw.recorded",
      entityType: "RightToWorkCheck",
      entityId: row.id,
      after: {
        method: args.input.method,
        outcome: args.input.outcome,
        excuse: assessment.excuse,
        evidenceCount: uniqueKeys.length
      }
    });

    return row;
  });

  return { id: created.id, assessment };
}
