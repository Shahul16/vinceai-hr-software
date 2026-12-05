import type { EmployeeContext, EmployeeId, EmployerId, Pence } from "@vw/core";
import { recordAudit, tenantClient, withCronContext, withTenantContext, type Prisma, type TenantContext } from "@vw/db";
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
export async function loadEmployeeContext(
  employeeId: string,
  dbClient?: Pick<Prisma.TransactionClient, "employee">
): Promise<EmployeeContext> {
  const client = dbClient ?? (await withCronContext(async (tx) => tx));
  const e = await client.employee.findUniqueOrThrow({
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
  return withTenantContext(args.ctx, async (tx: Prisma.TransactionClient) => {
    const context = await loadEmployeeContext(args.employeeId, tx);
    const obligations = deriveObligations(args.change, context, args.today);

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

    await recordAudit({
      ctx: args.ctx,
      tx,
      employerId: context.employee.employerId,
      action: `change.${args.change.kind}`,
      entityType: "Employee",
      entityId: args.employeeId,
      after: { change: args.change, obligationsCreated: obligations.map((o) => o.ruleId) }
    });

    return obligations;
  });
}

/** Standing obligations across an employer, recalculated on a schedule. */
export async function refreshStandingObligations(employerId: string, today: IsoDate): Promise<number> {
  return withCronContext(async (tx) => {
    const employees = await tx.employee.findMany({
      where: { employerId, status: { not: "left" }, deletedAt: null },
      select: { id: true }
    });

    let created = 0;
    for (const { id } of employees) {
      const context = await loadEmployeeContext(id, tx);
      const obligations = deriveStandingObligations(context, today);
      for (const o of obligations) {
        const exists = await tx.obligation.findFirst({
          where: { employeeId: id, ruleId: o.ruleId, status: { in: ["open", "in_progress"] } },
          select: { id: true }
        });
        if (exists) continue;
        await tx.obligation.create({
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
  });
}

export async function refreshStandingObligationsForTenant(
  ctx: TenantContext,
  employerId: string,
  today: IsoDate
): Promise<number> {
  const db = tenantClient(ctx);
  const employees = await db.employee.findMany({
    where: { employerId, status: { not: "left" }, deletedAt: null },
    select: { id: true }
  });
  let created = 0;
  for (const { id } of employees) {
    created += await withTenantContext(ctx, async (tx) => {
      const context = await loadEmployeeContext(id, tx);
      const obligations = deriveStandingObligations(context, today);
      let added = 0;
      for (const o of obligations) {
        const exists = await tx.obligation.findFirst({
          where: { employeeId: id, ruleId: o.ruleId, status: { in: ["open", "in_progress"] } },
          select: { id: true }
        });
        if (exists) continue;
        await tx.obligation.create({
          data: {
            employerId, employeeId: o.employeeId, ruleId: o.ruleId, severity: o.severity,
            title: o.title, detail: o.detail, action: o.action,
            createdOn: new Date(`${o.createdOn}T00:00:00Z`),
            dueOn: new Date(`${o.dueOn}T00:00:00Z`),
            workingDaysAllowed: o.workingDaysAllowed,
            trace: o.trace as never, rulesVersion: o.rulesVersion
          }
        });
        added++;
      }
      return added;
    });
  }
  return created;
}
