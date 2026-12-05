import { scopedEmployerFilter, tenantClient, type TenantContext } from "@vw/db";
import { assertIsoDate, workingDaysBetween, type Nation } from "@vw/workdays";
import { isDemoDeployment } from "@/lib/env";
import {
  demoListAnnouncements,
  demoListClosedObligations,
  demoListLeaves,
  demoListOpenObligations,
  demoListTimesheets,
  demoListWorkers
} from "@/lib/demo-store";

const NATION_MAP: Record<string, Nation> = {
  england_and_wales: "england-and-wales",
  scotland: "scotland",
  northern_ireland: "northern-ireland"
};

export const iso = (d: Date) => assertIsoDate(d.toISOString().slice(0, 10));

export interface WorkerRow {
  id: string;
  forename: string;
  surname: string;
  jobTitle: string;
  workLocation?: string;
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

export interface LeaveRequestRow {
  id: string;
  employeeId: string;
  employeeName: string;
  leaveType: "annual" | "sick" | "unauthorised";
  startDate: string;
  endDate: string;
  workingDays: number;
  status: "pending" | "approved" | "declined";
  notes: string;
}

export interface TimesheetRow {
  id: string;
  employeeId: string;
  employeeName: string;
  project: string;
  date: string;
  hours: number;
  status: "logged" | "submitted" | "approved";
}

export interface AnnouncementRow {
  id: string;
  title: string;
  body: string;
  createdAtIso: string;
}

export interface WorkspaceSettingsData {
  legalName: string;
  companyNumber: string;
  nation: "england_and_wales" | "scotland" | "northern_ireland";
  licenceNumber: string;
  licenceExpiresOn: string;
  cosAllocation: number;
  cosUsed: number;
  authorisingOfficerName: string;
  authorisingOfficerEmail: string;
}

export interface SubscriptionRow {
  id: string;
  planKey: string;
  status: string;
  paymentMethod: string;
  currentPeriodEnd: Date;
}

export interface InvoiceRow {
  id: string;
  invoiceNumber: string;
  invoiceDate: Date;
  grossPence: number;
  status: string;
}

export interface SubscriptionSummary {
  subscription: SubscriptionRow | null;
  invoices: InvoiceRow[];
}

/** Workers in scope, with everything the list needs in one query. */
export async function listWorkers(ctx: TenantContext): Promise<WorkerRow[]> {
  if (isDemoDeployment()) {
    return demoListWorkers().map((w) => ({ ...w, workLocation: "United Kingdom" }));
  }
  const db = tenantClient(ctx);
  const employees = await db.employee.findMany({
    where: { deletedAt: null, employer: scopedEmployerFilter(ctx) },
    orderBy: [{ status: "asc" }, { surname: "asc" }],
    select: {
      id: true, forename: true, surname: true, jobTitle: true, workLocation: true, status: true,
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
    const salaryDiverges =
      e.sponsoredWorker !== null && e.annualSalaryPence !== e.sponsoredWorker.cosSalaryPence;
    return {
      id: e.id,
      forename: e.forename,
      surname: e.surname,
      jobTitle: e.jobTitle,
      workLocation: e.workLocation,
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
  id: string; forename: string; surname: string; jobTitle: string; workLocation: string;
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
  const db = tenantClient(ctx);
  const rows = await db.obligation.findMany({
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
  const db = tenantClient(ctx);
  return db.obligation.findMany({
    where: { status: { in: ["discharged", "waived"] }, employer: scopedEmployerFilter(ctx) },
    orderBy: { dischargedOn: "desc" },
    take: limit,
    include: { employee: { select: { forename: true, surname: true } } }
  }) as unknown as Promise<ClosedObligationRow[]>;
}

interface RawAbsence {
  id: string;
  employeeId: string;
  type: string;
  startDate: Date;
  endDate: Date;
  isAuthorised: boolean;
  workingDays: number;
  notes: string | null;
  employee: { forename: string; surname: string };
}

interface RawDecisionEvent {
  entityId: string;
  after: unknown;
}

export async function listLeaveRequests(ctx: TenantContext): Promise<LeaveRequestRow[]> {
  if (isDemoDeployment()) return demoListLeaves();
  const db = tenantClient(ctx);
  const employerAuditScope = ctx.employerIds.length > 0 ? { employerId: { in: ctx.employerIds } } : {};
  const [absences, decisions] = await Promise.all([
    db.absence.findMany({
      where: { employee: { deletedAt: null, employer: scopedEmployerFilter(ctx) } },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { employee: { select: { forename: true, surname: true } } }
    }) as unknown as Promise<RawAbsence[]>,
    db.auditEvent.findMany({
      where: {
        organisationId: ctx.organisationId,
        ...employerAuditScope,
        action: { in: ["leave.requested", "leave.decided"] }
      },
      orderBy: { occurredAt: "asc" },
      select: { entityId: true, after: true }
    }) as unknown as Promise<RawDecisionEvent[]>
  ]);

  const statusMap = new Map<string, "pending" | "approved" | "declined">();
  for (const ev of decisions) {
    const after = ev.after as { status?: string } | null;
    if (after?.status === "approved" || after?.status === "declined" || after?.status === "pending") {
      statusMap.set(ev.entityId, after.status);
    }
  }

  return absences.map((row) => {
    const rawNotes = row.notes ?? "";
    const isAnnual = rawNotes.startsWith("[annual]");
    const cleanNotes = isAnnual ? rawNotes.replace(/^\[annual\]\s*/, "") : rawNotes;
    const leaveType: LeaveRequestRow["leaveType"] =
      row.type === "sickness"
        ? "sick"
        : row.type === "unauthorised"
          ? "unauthorised"
          : "annual";
    const status = statusMap.get(row.id) ?? (row.isAuthorised ? "approved" : "declined");
    return {
      id: row.id,
      employeeId: row.employeeId,
      employeeName: `${row.employee.forename} ${row.employee.surname}`,
      leaveType,
      startDate: row.startDate.toISOString().slice(0, 10),
      endDate: row.endDate.toISOString().slice(0, 10),
      workingDays: row.workingDays,
      status,
      notes: cleanNotes
    };
  });
}

export async function listTimesheets(ctx: TenantContext): Promise<TimesheetRow[]> {
  if (isDemoDeployment()) return demoListTimesheets();
  const db = tenantClient(ctx);
  const rows = await db.auditEvent.findMany({
    where: {
      organisationId: ctx.organisationId,
      ...(ctx.employerIds.length > 0 ? { employerId: { in: ctx.employerIds } } : {}),
      entityType: "Timesheet",
      action: "timesheet.logged"
    },
    orderBy: { occurredAt: "desc" },
    take: 100,
    select: { entityId: true, after: true }
  });

  return rows
    .map((r): TimesheetRow | null => {
      const data = r.after as {
        employeeId?: string;
        employeeName?: string;
        project?: string;
        date?: string;
        hours?: number;
        status?: "logged" | "submitted" | "approved";
      } | null;
      if (!data?.employeeId || !data.project || !data.date || typeof data.hours !== "number") return null;
      return {
        id: r.entityId,
        employeeId: data.employeeId,
        employeeName: data.employeeName ?? "Employee",
        project: data.project,
        date: data.date,
        hours: data.hours,
        status: data.status ?? "logged"
      };
    })
    .filter((v): v is TimesheetRow => v !== null);
}

interface RawAnnouncementEvent {
  entityId: string;
  occurredAt: Date;
  after: unknown;
}

export async function listAnnouncements(ctx: TenantContext): Promise<AnnouncementRow[]> {
  if (isDemoDeployment()) return demoListAnnouncements();
  const db = tenantClient(ctx);
  const rows = (await db.auditEvent.findMany({
    where: {
      organisationId: ctx.organisationId,
      ...(ctx.employerIds.length > 0 ? { OR: [{ employerId: { in: ctx.employerIds } }, { employerId: null }] } : {}),
      entityType: "Announcement",
      action: "announcement.published"
    },
    orderBy: { occurredAt: "desc" },
    take: 50,
    select: { entityId: true, occurredAt: true, after: true }
  })) as unknown as RawAnnouncementEvent[];

  return rows
    .map((r): AnnouncementRow | null => {
      const data = r.after as { title?: string; body?: string; createdAtIso?: string } | null;
      if (!data?.title || !data.body) return null;
      return {
        id: r.entityId,
        title: data.title,
        body: data.body,
        createdAtIso: data.createdAtIso ?? r.occurredAt.toISOString().slice(0, 10)
      };
    })
    .filter((v): v is AnnouncementRow => v !== null);
}

interface RawEmployerSettings {
  legalName: string;
  companyNumber: string | null;
  nation: "england_and_wales" | "scotland" | "northern_ireland";
  sponsorLicences: Array<{
    licenceNumber: string;
    expiresOn: Date;
    cosAllocation: number;
    cosUsed: number;
    keyPersonnel: Array<{ personName: string; email: string }>;
  }>;
}

export async function getWorkspaceSettings(ctx: TenantContext): Promise<WorkspaceSettingsData | null> {
  if (isDemoDeployment()) return null;
  const db = tenantClient(ctx);
  const employer = (await db.employer.findFirst({
    where: scopedEmployerFilter(ctx),
    include: {
      sponsorLicences: {
        orderBy: { expiresOn: "desc" },
        take: 1,
        include: {
          keyPersonnel: {
            where: { role: "authorising_officer", endedOn: null },
            take: 1
          }
        }
      }
    }
  })) as unknown as RawEmployerSettings | null;
  if (!employer) return null;
  const lic = employer.sponsorLicences[0] ?? null;
  const ao = lic?.keyPersonnel[0] ?? null;
  return {
    legalName: employer.legalName,
    companyNumber: employer.companyNumber ?? "",
    nation: employer.nation,
    licenceNumber: lic?.licenceNumber && lic.licenceNumber !== "PENDING-SETUP" ? lic.licenceNumber : "",
    licenceExpiresOn: lic ? lic.expiresOn.toISOString().slice(0, 10) : "",
    cosAllocation: lic?.cosAllocation ?? 0,
    cosUsed: lic?.cosUsed ?? 0,
    authorisingOfficerName: ao?.personName ?? "",
    authorisingOfficerEmail: ao?.email ?? ""
  };
}

export async function getSubscriptionSummary(ctx: TenantContext): Promise<SubscriptionSummary> {
  if (isDemoDeployment()) return { subscription: null, invoices: [] };
  const db = tenantClient(ctx);
  const [subscription, invoices] = await Promise.all([
    db.subscription.findFirst({
      where: { organisationId: ctx.organisationId },
      orderBy: { updatedAt: "desc" }
    }) as unknown as Promise<SubscriptionRow | null>,
    db.invoice.findMany({
      where: { organisationId: ctx.organisationId },
      orderBy: { invoiceDate: "desc" },
      take: 24
    }) as unknown as Promise<InvoiceRow[]>
  ]);
  return { subscription, invoices };
}
