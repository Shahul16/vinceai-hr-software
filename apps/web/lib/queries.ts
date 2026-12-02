import { prisma, scopedEmployerFilter, type TenantContext } from "@vw/db";
import { assertIsoDate, workingDaysBetween, type Nation } from "@vw/workdays";
import { isDemoDeployment } from "@/lib/env";
import {
  demoListClosedObligations,
  demoListOpenObligations,
  demoListWorkers
} from "@/lib/demo-store";

const NATION_MAP: Record<string, Nation> = {
  england_and_wales: "england-and-wales",
  scotland: "scotland",
  northern_ireland: "northern-ireland"
};

export const iso = (d: Date) => assertIsoDate(d.toISOString().slice(0, 10));

/**
 * Explicit view models.
 *
 * The pages depend on THESE, not on Prisma's inferred result types. That
 * keeps the UI typechecking identical whether or not the Prisma client has
 * been generated — a build must not become type-unsafe just because codegen
 * ran differently on the deploy host than on a laptop.
 */
export interface WorkerRow {
  id: string;
  forename: string;
  surname: string;
  jobTitle: string;
  status: "pending" | "active" | "left";
  annualSalaryPence: number;
  sponsoredWorker: {
    cosReference: string;
    cosSalaryPence: number;
    cosSocCode: string;
    permissionExpiresOn: Date;
  } | null;
  rtw: {
    excuse: "none" | "indefinite" | "time_limited";
    outcome: string;
    followUpDueOn: Date | null;
  } | null;
  salaryDiverges: boolean;
  openObligations: number;
  hasBlocking: boolean;
}

export interface ObligationRow {
  id: string;
  ruleId: string;
  title: string;
  detail: string;
  action: string;
  createdOn: Date;
  dueOn: Date;
  dueOnIso: string;
  workingDaysAllowed: number | null;
  workingDaysLeft: number | null;
  rulesVersion: string;
  trace: Array<{ step: string; detail: string }> | null;
}

export interface ClosedObligationRow {
  id: string;
  title: string;
  status: string;
  dueOn: Date;
  dischargedOn: Date | null;
  smsReference: string | null;
  employee: { forename: string; surname: string } | null;
}

/** Workers in scope, with everything the list needs in one query. */
export async function listWorkers(ctx: TenantContext): Promise<WorkerRow[]> {
  if (isDemoDeployment()) return demoListWorkers();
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

  return (employees as unknown as RawWorker[]).map((e): WorkerRow => {
    const rtw = e.rightToWorkChecks[0] ?? null;
    // The divergence that only a system holding BOTH records can see.
    const salaryDiverges =
      e.sponsoredWorker !== null && e.annualSalaryPence !== e.sponsoredWorker.cosSalaryPence;
    return {
      id: e.id,
      forename: e.forename,
      surname: e.surname,
      jobTitle: e.jobTitle,
      status: e.status,
      annualSalaryPence: e.annualSalaryPence,
      sponsoredWorker: e.sponsoredWorker,
      rtw,
      salaryDiverges,
      openObligations: e.obligations.length,
      hasBlocking: e.obligations.some((o) => o.severity === "blocking")
    };
  });
}

interface RawWorker {
  id: string; forename: string; surname: string; jobTitle: string;
  status: "pending" | "active" | "left"; annualSalaryPence: number;
  sponsoredWorker: WorkerRow["sponsoredWorker"];
  rightToWorkChecks: NonNullable<WorkerRow["rtw"]>[];
  obligations: Array<{ id: string; severity: string }>;
}

interface RawObligation {
  id: string; ruleId: string; title: string; detail: string; action: string;
  createdOn: Date; dueOn: Date; workingDaysAllowed: number | null;
  rulesVersion: string; trace: unknown;
  employer: { nation: string };
}

/** Open duties in scope, soonest first, with working days remaining. */
export async function listOpenObligations(ctx: TenantContext): Promise<ObligationRow[]> {
  if (isDemoDeployment()) return demoListOpenObligations();
  const rows = await prisma.obligation.findMany({
    where: { status: { in: ["open", "in_progress"] }, employer: scopedEmployerFilter(ctx) },
    orderBy: { dueOn: "asc" },
    include: {
      employee: { select: { forename: true, surname: true } },
      employer: { select: { nation: true } }
    }
  });

  const today = assertIsoDate(new Date().toISOString().slice(0, 10));
  return (rows as unknown as RawObligation[]).map((o): ObligationRow => {
    const nation = NATION_MAP[o.employer.nation] ?? "england-and-wales";
    const dueOn = iso(o.dueOn);
    // Working days, not calendar days — the deadline is a working-day one,
    // so counting down in calendar days would mislead over a bank holiday.
    const workingDaysLeft = o.workingDaysAllowed === null
      ? null
      : workingDaysBetween(today, dueOn, nation);
    return {
      id: o.id, ruleId: o.ruleId, title: o.title, detail: o.detail, action: o.action,
      createdOn: o.createdOn, dueOn: o.dueOn, dueOnIso: dueOn,
      workingDaysAllowed: o.workingDaysAllowed, workingDaysLeft,
      rulesVersion: o.rulesVersion,
      trace: Array.isArray(o.trace) ? (o.trace as Array<{ step: string; detail: string }>) : null
    };
  });
}

export async function listDischargedObligations(
  ctx: TenantContext, limit = 25
): Promise<ClosedObligationRow[]> {
  if (isDemoDeployment()) return demoListClosedObligations();
  return prisma.obligation.findMany({
    where: { status: { in: ["discharged", "waived"] }, employer: scopedEmployerFilter(ctx) },
    orderBy: { dischargedOn: "desc" },
    take: limit,
    include: { employee: { select: { forename: true, surname: true } } }
  }) as unknown as Promise<ClosedObligationRow[]>;
}
