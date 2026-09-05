import type { EmployeeContext, EmployeeId, EmployerId, Pence } from "@vw/core";
import { prisma, recordAudit, type Prisma, type TenantContext } from "@vw/db";
import { deriveObligations, deriveStandingObligations, type DomainChange, type Obligation } from "@vw/obligations";
import { assertIsoDate, type IsoDate, type Nation } from "@vw/workdays";

const NATION_MAP: Record<string, Nation> = {
  england_and_wales: "england-and-wales",
  scotland: "scotland",
  northern_ireland: "northern-ireland"
};

const iso = (d: Date | null): IsoDate | null =>
  d === null ? null : assertIsoDate(d.toISOString().slice(0, 10));

/** Load an employee as the pure engine expects to see them. */
export async function loadEmployeeContext(employeeId: string): Promise<EmployeeContext> {
  const e = await prisma.employee.findUniqueOrThrow({
    where: { id: employeeId },
    include: {
      sponsoredWorker: true,
      rightToWorkChecks: { where: { supersededById: null }, orderBy: { performedOn: "desc" }, take: 1 }
    }
  });

  const rtw = e.rightToWorkChecks[0];

  return {
    employee: {
      id: e.id as EmployeeId,
      employerId: e.employerId as EmployerId,
      payrollId: e.payrollId,
      forename: e.forename,
      surname: e.surname,
      dateOfBirth: iso(e.dateOfBirth)!,
      email: e.email,
      postcode: e.postcode,
      nation: NATION_MAP[e.nation] ?? "england-and-wales",
      employmentStartDate: iso(e.employmentStartDate)!,
      continuousServiceDate: iso(e.continuousServiceDate)!,
      leavingDate: iso(e.leavingDate),
      status: e.status,
      jobTitle: e.jobTitle,
      contractType: e.contractType,
      contractedHoursPerWeek: Number(e.contractedHoursPerWeek),
      annualSalaryPence: e.annualSalaryPence as Pence,
      workLocation: e.workLocation,
      statementOfParticularsIssuedOn: iso(e.statementOfParticularsIssuedOn)
    },
    sponsored: e.sponsoredWorker
      ? {
          employeeId: e.id as EmployeeId,
          route: e.sponsoredWorker.route,
          cosReference: e.sponsoredWorker.cosReference,
          cosJobTitle: e.sponsoredWorker.cosJobTitle,
          cosSocCode: e.sponsoredWorker.cosSocCode,
          cosSalaryPence: e.sponsoredWorker.cosSalaryPence as Pence,
          cosHoursPerWeek: Number(e.sponsoredWorker.cosHoursPerWeek),
          cosWorkLocation: e.sponsoredWorker.cosWorkLocation,
          permissionGrantedOn: iso(e.sponsoredWorker.permissionGrantedOn)!,
          permissionExpiresOn: iso(e.sponsoredWorker.permissionExpiresOn)!,
          contactDetailsVerifiedOn: iso(e.sponsoredWorker.contactDetailsVerifiedOn)
        }
      : null,
    rightToWork: rtw
      ? {
          employeeId: e.id as EmployeeId,
          method: rtw.method,
          performedOn: iso(rtw.performedOn)!,
          performedByUserId: rtw.performedByUserId,
          listType: rtw.listType as "A" | "B" | null,
          outcome: rtw.outcome as "confirmed" | "not_confirmed",
          statusExpiresOn: iso(rtw.statusExpiresOn),
          shareCodeLast4: rtw.shareCodeLast4,
          excuse: rtw.excuse,
          excuseExpiresOn: iso(rtw.excuseExpiresOn),
          followUpDueOn: iso(rtw.followUpDueOn),
          retainUntil: iso(rtw.retainUntil),
          evidenceKeys: rtw.evidenceKeys
        }
      : null
  };
}

/**
 * Apply a change, derive the obligations it creates, and persist both in
 * ONE transaction.
 *
 * The transaction matters: a salary change that commits without its Home
 * Office reporting duty is exactly the failure this product exists to
 * prevent. Either both land or neither does.
 */
export async function applyChange(args: {
  ctx: TenantContext;
  employeeId: string;
  change: DomainChange;
  today: IsoDate;
  mutate: (tx: Prisma.TransactionClient) => Promise<void>;
  triggeredByEntityType?: string;
  triggeredByEntityId?: string;
}): Promise<Obligation[]> {
  const context = await loadEmployeeContext(args.employeeId);
  const obligations = deriveObligations(args.change, context, args.today);

  await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await args.mutate(tx);
    if (obligations.length > 0) {
      await tx.obligation.createMany({
        data: obligations.map((o) => ({
          employerId: context.employee.employerId,
          employeeId: o.employeeId,
          ruleId: o.ruleId,
          severity: o.severity,
          title: o.title,
          detail: o.detail,
          action: o.action,
          createdOn: new Date(`${o.createdOn}T00:00:00Z`),
          dueOn: new Date(`${o.dueOn}T00:00:00Z`),
          workingDaysAllowed: o.workingDaysAllowed,
          trace: o.trace as never,
          rulesVersion: o.rulesVersion,
          triggeredByEntityType: args.triggeredByEntityType ?? null,
          triggeredByEntityId: args.triggeredByEntityId ?? null
        }))
      });
    }
  });

  await recordAudit({
    ctx: args.ctx,
    employerId: context.employee.employerId,
    action: `change.${args.change.kind}`,
    entityType: "Employee",
    entityId: args.employeeId,
    after: { change: args.change, obligationsCreated: obligations.map((o) => o.ruleId) }
  });

  return obligations;
}

/** Standing obligations across an employer, recalculated on a schedule. */
export async function refreshStandingObligations(employerId: string, today: IsoDate): Promise<number> {
  const employees = await prisma.employee.findMany({
    where: { employerId, status: { not: "left" }, deletedAt: null },
    select: { id: true }
  });

  let created = 0;
  for (const { id } of employees) {
    const context = await loadEmployeeContext(id);
    const obligations = deriveStandingObligations(context, today);
    for (const o of obligations) {
      // Standing obligations are idempotent: one open row per rule per
      // employee. Re-running the job must not spam the customer.
      const exists = await prisma.obligation.findFirst({
        where: { employeeId: id, ruleId: o.ruleId, status: { in: ["open", "in_progress"] } },
        select: { id: true }
      });
      if (exists) continue;
      await prisma.obligation.create({
        data: {
          employerId, employeeId: o.employeeId, ruleId: o.ruleId, severity: o.severity,
          title: o.title, detail: o.detail, action: o.action,
          createdOn: new Date(`${o.createdOn}T00:00:00Z`),
          dueOn: new Date(`${o.dueOn}T00:00:00Z`),
          workingDaysAllowed: o.workingDaysAllowed,
          trace: o.trace as never, rulesVersion: o.rulesVersion
        }
      });
      created++;
    }
  }
  return created;
}
