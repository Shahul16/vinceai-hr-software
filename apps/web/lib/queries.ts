import { prisma, scopedEmployerFilter, type TenantContext } from "@vw/db";
import { assertIsoDate, workingDaysBetween, type Nation } from "@vw/workdays";

const NATION_MAP: Record<string, Nation> = {
  england_and_wales: "england-and-wales",
  scotland: "scotland",
  northern_ireland: "northern-ireland"
};

export const iso = (d: Date) => assertIsoDate(d.toISOString().slice(0, 10));

/** Workers in scope, with everything the list needs in one query. */
export async function listWorkers(ctx: TenantContext) {
  const employees = await prisma.employee.findMany({
    where: { deletedAt: null, employer: scopedEmployerFilter(ctx) },
    orderBy: [{ status: "asc" }, { surname: "asc" }],
    select: {
      id: true, forename: true, surname: true, jobTitle: true, status: true,
      annualSalaryPence: true, employmentStartDate: true, leavingDate: true,
      employer: { select: { nation: true } },
      sponsoredWorker: {
        select: {
          cosReference: true, cosSalaryPence: true, cosJobTitle: true, cosSocCode: true,
          permissionExpiresOn: true, route: true
        }
      },
      rightToWorkChecks: {
        where: { supersededById: null },
        orderBy: { performedOn: "desc" },
        take: 1,
        select: { excuse: true, excuseExpiresOn: true, followUpDueOn: true, outcome: true, performedOn: true }
      },
      obligations: {
        where: { status: { in: ["open", "in_progress"] } },
        select: { id: true, severity: true }
      }
    }
  });

  return employees.map((e) => {
    const rtw = e.rightToWorkChecks[0] ?? null;
    // The divergence that only a system holding BOTH records can see.
    const salaryDiverges =
      e.sponsoredWorker !== null && e.annualSalaryPence !== e.sponsoredWorker.cosSalaryPence;
    return {
      ...e,
      rtw,
      salaryDiverges,
      openObligations: e.obligations.length,
      hasBlocking: e.obligations.some((o) => o.severity === "blocking")
    };
  });
}

/** Open duties in scope, soonest first, with working days remaining. */
export async function listOpenObligations(ctx: TenantContext) {
  const rows = await prisma.obligation.findMany({
    where: { status: { in: ["open", "in_progress"] }, employer: scopedEmployerFilter(ctx) },
    orderBy: { dueOn: "asc" },
    include: {
      employee: { select: { forename: true, surname: true } },
      employer: { select: { nation: true } }
    }
  });

  const today = assertIsoDate(new Date().toISOString().slice(0, 10));
  return rows.map((o) => {
    const nation = NATION_MAP[o.employer.nation] ?? "england-and-wales";
    const dueOn = iso(o.dueOn);
    // Working days, not calendar days — the deadline is a working-day one,
    // so counting down in calendar days would mislead over a bank holiday.
    const workingDaysLeft = o.workingDaysAllowed === null
      ? null
      : workingDaysBetween(today, dueOn, nation);
    return { ...o, dueOnIso: dueOn, workingDaysLeft };
  });
}

export async function listDischargedObligations(ctx: TenantContext, limit = 25) {
  return prisma.obligation.findMany({
    where: { status: { in: ["discharged", "waived"] }, employer: scopedEmployerFilter(ctx) },
    orderBy: { dischargedOn: "desc" },
    take: limit,
    include: { employee: { select: { forename: true, surname: true } } }
  });
}
