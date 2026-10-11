import { prisma, recordAudit, type Prisma, type TenantContext } from "@vw/db";
import { assessRightToWorkCheck, type RtwAssessment, type RtwInput } from "@vw/obligations";
import { assertIsoDate } from "@vw/workdays";

export type { RtwInput, RtwAssessment };

/**
 * Recording a right to work check.
 *
 * The product's position, which the UI copy must match: we record what the
 * employer DID. We never assert that someone has the right to work, and we
 * never decide whether a check was performed correctly — that is the
 * employer's statutory duty and, where it turns on judgement, a question for
 * an immigration adviser.
 *
 * What we do add is the arithmetic they get wrong: which statutory excuse
 * the check produces, when it expires, when the follow-up is due, and how
 * long the evidence must be kept (employment + 2 years — different from
 * every other retention period in the schema).
 */

/**
 * Persist a check. Append-only: a correction is a NEW row that supersedes
 * the old one, never an edit. The database enforces this with a trigger, so
 * a bug here cannot rewrite the evidence.
 */
export async function recordRightToWorkCheck(args: {
  ctx: TenantContext;
  employeeId: string;
  input: RtwInput;
  supersedesId?: string;
}): Promise<{ id: string; assessment: RtwAssessment }> {
  const employee = await prisma.employee.findUniqueOrThrow({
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

  const created = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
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
        evidenceKeys: args.input.evidenceKeys
      }
    });

    if (args.supersedesId) {
      await tx.rightToWorkCheck.update({
        where: { id: args.supersedesId },
        data: { supersededById: row.id }
      });
    }

    // A confirmed check discharges the blocking "no check on file" obligation.
    if (assessment.excuse !== "none") {
      await tx.obligation.updateMany({
        where: { employeeId: args.employeeId, ruleId: "RTW-BEFORE-START", status: { in: ["open", "in_progress"] } },
        data: { status: "discharged", dischargedOn: new Date(), dischargedByUserId: args.ctx.userId }
      });
    }

    return row;
  });

  await recordAudit({
    ctx: args.ctx,
    employerId: employee.employerId,
    action: "rtw.recorded",
    entityType: "RightToWorkCheck",
    entityId: created.id,
    after: { method: args.input.method, outcome: args.input.outcome, excuse: assessment.excuse }
    // Deliberately not logging the share code or evidence keys.
  });

  return { id: created.id, assessment };
}
