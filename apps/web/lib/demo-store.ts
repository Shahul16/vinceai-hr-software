import {
  pence,
  poundsToPence,
  type EmployeeContext,
  type EmployeeId,
  type EmployerId,
  type Pence
} from "@vw/core";
import {
  assessRightToWorkCheck,
  deriveObligations,
  type Obligation,
  type RtwAssessment,
  type RtwInput
} from "@vw/obligations";
import { assertIsoDate, workingDaysBetween, type IsoDate, type Nation } from "@vw/workdays";
import type { ClosedObligationRow, ObligationRow, WorkerRow } from "@/lib/queries";

export interface DemoEmployeeRecord {
  id: string;
  forename: string;
  surname: string;
  jobTitle: string;
  workLocation: string;
  nation: Nation;
  status: "pending" | "active" | "left";
  employmentStartDate: IsoDate;
  annualSalaryPence: Pence;
  contractedHoursPerWeek: number;
  sponsoredWorker: {
    cosReference: string;
    cosSalaryPence: Pence;
    cosJobTitle: string;
    cosSocCode: string;
    cosHoursPerWeek: number;
    cosWorkLocation: string;
    permissionGrantedOn: IsoDate;
    permissionExpiresOn: Date;
    permissionExpiresIso: IsoDate;
  } | null;
  rtw: {
    id: string;
    method: RtwInput["method"];
    performedOn: IsoDate;
    outcome: "confirmed" | "not_confirmed";
    excuse: "none" | "indefinite" | "time_limited";
    followUpDueOn: Date | null;
    followUpDueIso: IsoDate | null;
  } | null;
}

export interface DemoObligationRecord {
  id: string;
  employeeId: string;
  ruleId: string;
  severity: Obligation["severity"];
  title: string;
  detail: string;
  action: string;
  createdOn: Date;
  dueOn: Date;
  dueOnIso: string;
  workingDaysAllowed: number | null;
  rulesVersion: string;
  trace: Array<{ step: string; detail: string }> | null;
  status: "open" | "discharged" | "waived";
  dischargedOn: Date | null;
  smsReference: string | null;
  waivedReason: string | null;
}

export interface DemoLeaveRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  leaveType: "annual" | "sick" | "unauthorised";
  startDate: IsoDate;
  endDate: IsoDate;
  workingDays: number;
  status: "pending" | "approved" | "declined";
  notes: string;
}

export interface DemoTimesheetRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  project: string;
  date: IsoDate;
  hours: number;
  status: "submitted" | "approved";
}

export interface DemoAnnouncementRecord {
  id: string;
  title: string;
  body: string;
  createdAtIso: string;
}

interface DemoState {
  employees: DemoEmployeeRecord[];
  obligations: DemoObligationRecord[];
  leaves: DemoLeaveRecord[];
  timesheets: DemoTimesheetRecord[];
  announcements: DemoAnnouncementRecord[];
  seq: number;
}

function createInitialState(): DemoState {
  return {
    seq: 10,
    employees: [
      {
        id: "demo-worker-amira",
        forename: "Amira",
        surname: "Khan",
        jobTitle: "Operations Manager",
        workLocation: "London — Head Office",
        nation: "england-and-wales",
        status: "active",
        employmentStartDate: assertIsoDate("2025-02-01"),
        annualSalaryPence: poundsToPence(42000),
        contractedHoursPerWeek: 37.5,
        sponsoredWorker: {
          cosReference: "DEMO-COS-001",
          cosSalaryPence: poundsToPence(42000),
          cosJobTitle: "Operations Manager",
          cosSocCode: "3543",
          cosHoursPerWeek: 37.5,
          cosWorkLocation: "London — Head Office",
          permissionGrantedOn: assertIsoDate("2025-01-15"),
          permissionExpiresOn: new Date("2027-09-30T00:00:00.000Z"),
          permissionExpiresIso: assertIsoDate("2027-09-30")
        },
        rtw: {
          id: "demo-rtw-1",
          method: "online_share_code",
          performedOn: assertIsoDate("2025-01-25"),
          outcome: "confirmed",
          excuse: "time_limited",
          followUpDueOn: new Date("2027-03-31T00:00:00.000Z"),
          followUpDueIso: assertIsoDate("2027-03-31")
        }
      },
      {
        id: "demo-worker-priya",
        forename: "Priya",
        surname: "Nair",
        jobTitle: "Senior Care Coordinator",
        workLocation: "Manchester Care Hub",
        nation: "england-and-wales",
        status: "active",
        employmentStartDate: assertIsoDate("2025-05-12"),
        annualSalaryPence: poundsToPence(31500),
        contractedHoursPerWeek: 37.5,
        sponsoredWorker: {
          cosReference: "DEMO-COS-002",
          cosSalaryPence: poundsToPence(31500),
          cosJobTitle: "Senior Care Coordinator",
          cosSocCode: "6135",
          cosHoursPerWeek: 37.5,
          cosWorkLocation: "Manchester Care Hub",
          permissionGrantedOn: assertIsoDate("2025-05-01"),
          permissionExpiresOn: new Date("2027-04-30T00:00:00.000Z"),
          permissionExpiresIso: assertIsoDate("2027-04-30")
        },
        rtw: {
          id: "demo-rtw-2",
          method: "online_share_code",
          performedOn: assertIsoDate("2025-05-08"),
          outcome: "confirmed",
          excuse: "time_limited",
          followUpDueOn: new Date("2027-04-30T00:00:00.000Z"),
          followUpDueIso: assertIsoDate("2027-04-30")
        }
      },
      {
        id: "demo-worker-david",
        forename: "David",
        surname: "Bennett",
        jobTitle: "HR & People Advisor",
        workLocation: "London — Head Office",
        nation: "england-and-wales",
        status: "active",
        employmentStartDate: assertIsoDate("2024-09-01"),
        annualSalaryPence: poundsToPence(38000),
        contractedHoursPerWeek: 37.5,
        sponsoredWorker: null,
        rtw: {
          id: "demo-rtw-3",
          method: "idsp_digital",
          performedOn: assertIsoDate("2024-08-20"),
          outcome: "confirmed",
          excuse: "indefinite",
          followUpDueOn: null,
          followUpDueIso: null
        }
      }
    ],
    obligations: [
      {
        id: "demo-duty-001",
        employeeId: "demo-worker-amira",
        ruleId: "UKVI-RPT-REVIEW",
        severity: "warning",
        title: "Verify sponsored contact details — Amira Khan",
        detail: "Annual check of residential address and contact details on file.",
        action: "Confirm contact details match HR records and mark reported or reviewed.",
        createdOn: new Date("2026-11-25T00:00:00.000Z"),
        dueOn: new Date("2026-12-16T00:00:00.000Z"),
        dueOnIso: "2026-12-16",
        workingDaysAllowed: 10,
        rulesVersion: "immigration-2026-09.1",
        trace: [
          { step: "input", detail: "Sponsored worker Amira Khan (DEMO-COS-001)" },
          { step: "check", detail: "Contact details review window open" }
        ],
        status: "open",
        dischargedOn: null,
        smsReference: null,
        waivedReason: null
      }
    ],
    leaves: [
      {
        id: "demo-leave-1",
        employeeId: "demo-worker-priya",
        employeeName: "Priya Nair",
        leaveType: "annual",
        startDate: assertIsoDate("2026-12-21"),
        endDate: assertIsoDate("2026-12-24"),
        workingDays: 4,
        status: "pending",
        notes: "Year-end annual leave request"
      }
    ],
    timesheets: [
      {
        id: "demo-ts-1",
        employeeId: "demo-worker-amira",
        employeeName: "Amira Khan",
        project: "Operations & Care Roster",
        date: assertIsoDate("2026-12-01"),
        hours: 7.5,
        status: "approved"
      }
    ],
    announcements: [
      {
        id: "demo-ann-1",
        title: "Right-to-Work document refresh",
        body: "Employees with time-limited visas should share updated eVisa share codes 30 days before expiry.",
        createdAtIso: "2026-11-28"
      }
    ]
  };
}

const globalForDemo = globalThis as unknown as { __vwDemoState?: DemoState };

function state(): DemoState {
  if (!globalForDemo.__vwDemoState) {
    globalForDemo.__vwDemoState = createInitialState();
  }
  return globalForDemo.__vwDemoState;
}

export function resetDemoStore(): void {
  globalForDemo.__vwDemoState = createInitialState();
}

function nextId(prefix: string): string {
  const s = state();
  s.seq += 1;
  return `${prefix}-${s.seq}`;
}

function toEmployeeContext(e: DemoEmployeeRecord): EmployeeContext {
  return {
    employee: {
      id: e.id as EmployeeId,
      employerId: "demo-employer" as EmployerId,
      payrollId: e.id,
      forename: e.forename,
      surname: e.surname,
      dateOfBirth: assertIsoDate("1990-01-01"),
      email: null,
      postcode: null,
      nation: e.nation,
      employmentStartDate: e.employmentStartDate,
      continuousServiceDate: e.employmentStartDate,
      leavingDate: null,
      status: e.status,
      jobTitle: e.jobTitle,
      contractType: "permanent",
      contractedHoursPerWeek: e.contractedHoursPerWeek,
      annualSalaryPence: e.annualSalaryPence,
      workLocation: e.workLocation,
      statementOfParticularsIssuedOn: e.employmentStartDate
    },
    sponsored: e.sponsoredWorker
      ? {
          employeeId: e.id as EmployeeId,
          route: "skilled_worker",
          cosReference: e.sponsoredWorker.cosReference,
          cosJobTitle: e.sponsoredWorker.cosJobTitle,
          cosSocCode: e.sponsoredWorker.cosSocCode,
          cosSalaryPence: e.sponsoredWorker.cosSalaryPence,
          cosHoursPerWeek: e.sponsoredWorker.cosHoursPerWeek,
          cosWorkLocation: e.sponsoredWorker.cosWorkLocation,
          permissionGrantedOn: e.sponsoredWorker.permissionGrantedOn,
          permissionExpiresOn: e.sponsoredWorker.permissionExpiresIso,
          contactDetailsVerifiedOn: null
        }
      : null,
    rightToWork: e.rtw
      ? {
          employeeId: e.id as EmployeeId,
          method: e.rtw.method,
          performedOn: e.rtw.performedOn,
          performedByUserId: "demo-user",
          listType: null,
          outcome: e.rtw.outcome,
          statusExpiresOn: e.rtw.followUpDueIso,
          shareCodeLast4: null,
          excuse: e.rtw.excuse,
          excuseExpiresOn: e.rtw.followUpDueIso,
          followUpDueOn: e.rtw.followUpDueIso,
          retainUntil: null,
          evidenceKeys: []
        }
      : null
  };
}

function pushDerivedObligations(obligations: Obligation[]): void {
  const s = state();
  for (const o of obligations) {
    s.obligations.unshift({
      id: nextId("demo-duty"),
      employeeId: o.employeeId,
      ruleId: o.ruleId,
      severity: o.severity,
      title: o.title,
      detail: o.detail,
      action: o.action,
      createdOn: new Date(`${o.createdOn}T00:00:00.000Z`),
      dueOn: new Date(`${o.dueOn}T00:00:00.000Z`),
      dueOnIso: o.dueOn,
      workingDaysAllowed: o.workingDaysAllowed,
      rulesVersion: o.rulesVersion,
      trace: o.trace,
      status: "open",
      dischargedOn: null,
      smsReference: null,
      waivedReason: null
    });
  }
}

export function demoListWorkers(): WorkerRow[] {
  const s = state();
  return s.employees.map((e): WorkerRow => {
    const open = s.obligations.filter((o) => o.employeeId === e.id && o.status === "open");
    return {
      id: e.id,
      forename: e.forename,
      surname: e.surname,
      jobTitle: e.jobTitle,
      status: e.status,
      annualSalaryPence: e.annualSalaryPence,
      sponsoredWorker: e.sponsoredWorker
        ? {
            cosReference: e.sponsoredWorker.cosReference,
            cosSalaryPence: e.sponsoredWorker.cosSalaryPence,
            cosSocCode: e.sponsoredWorker.cosSocCode,
            permissionExpiresOn: e.sponsoredWorker.permissionExpiresOn
          }
        : null,
      rtw: e.rtw
        ? {
            excuse: e.rtw.excuse,
            outcome: e.rtw.outcome,
            followUpDueOn: e.rtw.followUpDueOn
          }
        : null,
      salaryDiverges:
        e.sponsoredWorker !== null && e.annualSalaryPence !== e.sponsoredWorker.cosSalaryPence,
      openObligations: open.length,
      hasBlocking: open.some((o) => o.severity === "blocking" || o.severity === "critical")
    };
  });
}

export function demoGetEmployeeRecord(id: string): DemoEmployeeRecord | null {
  return state().employees.find((e) => e.id === id) ?? null;
}

export function demoAddEmployee(input: {
  forename: string;
  surname: string;
  jobTitle: string;
  workLocation: string;
  nation: Nation;
  annualSalaryPounds: number;
  sponsored: boolean;
  cosReference?: string;
  cosSocCode?: string;
  permissionExpiresOn?: string;
}): DemoEmployeeRecord {
  const s = state();
  const id = nextId("demo-worker");
  const todayIso = assertIsoDate(new Date().toISOString().slice(0, 10));
  const salaryPence = poundsToPence(input.annualSalaryPounds);
  const expIso = assertIsoDate(input.permissionExpiresOn || "2028-01-31");

  const record: DemoEmployeeRecord = {
    id,
    forename: input.forename.trim(),
    surname: input.surname.trim(),
    jobTitle: input.jobTitle.trim(),
    workLocation: input.workLocation.trim() || "London — Head Office",
    nation: input.nation,
    status: "active",
    employmentStartDate: todayIso,
    annualSalaryPence: salaryPence,
    contractedHoursPerWeek: 37.5,
    sponsoredWorker: input.sponsored
      ? {
          cosReference: (input.cosReference || `DEMO-COS-${s.seq + 1}`).trim(),
          cosSalaryPence: salaryPence,
          cosJobTitle: input.jobTitle.trim(),
          cosSocCode: (input.cosSocCode || "3543").trim(),
          cosHoursPerWeek: 37.5,
          cosWorkLocation: input.workLocation.trim() || "London — Head Office",
          permissionGrantedOn: todayIso,
          permissionExpiresOn: new Date(`${expIso}T00:00:00.000Z`),
          permissionExpiresIso: expIso
        }
      : null,
    rtw: null
  };

  s.employees.unshift(record);
  const obligations = deriveObligations(
    { kind: "employment_started", on: todayIso },
    toEmployeeContext(record),
    todayIso
  );
  pushDerivedObligations(obligations);
  return record;
}

export function demoChangeSalary(
  id: string,
  newAnnualSalaryPounds: number,
  effectiveDate: string
): { fromPence: Pence; toPence: Pence; obligationsCreated: Obligation[] } | null {
  const employee = demoGetEmployeeRecord(id);
  if (!employee) return null;

  const fromPence = employee.annualSalaryPence;
  const toPence = poundsToPence(newAnnualSalaryPounds);
  const on = assertIsoDate(effectiveDate);
  const today = assertIsoDate(new Date().toISOString().slice(0, 10));

  const obligations = deriveObligations(
    { kind: "salary_changed", on, fromPence, toPence },
    toEmployeeContext(employee),
    today
  );
  employee.annualSalaryPence = toPence;
  pushDerivedObligations(obligations);

  return { fromPence, toPence, obligationsCreated: obligations };
}

export function demoUpdateEmployeeProfile(
  id: string,
  patch: { jobTitle?: string; workLocation?: string; status?: "pending" | "active" | "left" }
): { employee: DemoEmployeeRecord; obligationsCreated: Obligation[] } | null {
  const employee = demoGetEmployeeRecord(id);
  if (!employee) return null;

  const today = assertIsoDate(new Date().toISOString().slice(0, 10));
  const created: Obligation[] = [];

  if (patch.jobTitle && patch.jobTitle.trim() !== employee.jobTitle) {
    const nextTitle = patch.jobTitle.trim();
    created.push(
      ...deriveObligations(
        { kind: "job_title_changed", on: today, from: employee.jobTitle, to: nextTitle },
        toEmployeeContext(employee),
        today
      )
    );
    employee.jobTitle = nextTitle;
  }

  if (patch.workLocation && patch.workLocation.trim() !== employee.workLocation) {
    const nextLoc = patch.workLocation.trim();
    created.push(
      ...deriveObligations(
        { kind: "location_changed", on: today, from: employee.workLocation, to: nextLoc },
        toEmployeeContext(employee),
        today
      )
    );
    employee.workLocation = nextLoc;
  }

  if (patch.status && patch.status !== employee.status) {
    if (patch.status === "left") {
      created.push(
        ...deriveObligations(
          { kind: "employment_ended", on: today, reason: "resigned" },
          toEmployeeContext(employee),
          today
        )
      );
    }
    employee.status = patch.status;
  }

  pushDerivedObligations(created);
  return { employee, obligationsCreated: created };
}

export function demoRecordRightToWork(
  id: string,
  input: RtwInput
): { id: string; assessment: RtwAssessment } | null {
  const employee = demoGetEmployeeRecord(id);
  if (!employee) return null;

  const today = assertIsoDate(new Date().toISOString().slice(0, 10));
  const assessment = assessRightToWorkCheck(input, employee.employmentStartDate, null, today);
  const rtwId = nextId("demo-rtw");

  employee.rtw = {
    id: rtwId,
    method: input.method,
    performedOn: input.performedOn,
    outcome: input.outcome,
    excuse: assessment.excuse,
    followUpDueOn: assessment.followUpDueOn
      ? new Date(`${assessment.followUpDueOn}T00:00:00.000Z`)
      : null,
    followUpDueIso: assessment.followUpDueOn
  };

  if (assessment.excuse !== "none") {
    for (const o of state().obligations) {
      if (o.employeeId === id && o.ruleId === "RTW-BEFORE-START" && o.status === "open") {
        o.status = "discharged";
        o.dischargedOn = new Date();
        o.smsReference = "RTW-CONFIRMED";
      }
    }
  }

  return { id: rtwId, assessment };
}

export function demoListOpenObligations(): ObligationRow[] {
  const today = assertIsoDate(new Date().toISOString().slice(0, 10));
  const s = state();
  return s.obligations
    .filter((o) => o.status === "open")
    .sort((a, b) => a.dueOnIso.localeCompare(b.dueOnIso))
    .map((o) => {
      const emp = s.employees.find((e) => e.id === o.employeeId);
      const nation = emp?.nation ?? "england-and-wales";
      const due = assertIsoDate(o.dueOnIso);
      return {
        id: o.id,
        ruleId: o.ruleId,
        title: o.title,
        detail: o.detail,
        action: o.action,
        createdOn: o.createdOn,
        dueOn: o.dueOn,
        dueOnIso: o.dueOnIso,
        workingDaysAllowed: o.workingDaysAllowed,
        workingDaysLeft: o.workingDaysAllowed === null ? null : workingDaysBetween(today, due, nation),
        rulesVersion: o.rulesVersion,
        trace: o.trace
      };
    });
}

export function demoListClosedObligations(): ClosedObligationRow[] {
  const s = state();
  return s.obligations
    .filter((o) => o.status !== "open")
    .map((o) => {
      const emp = s.employees.find((e) => e.id === o.employeeId);
      return {
        id: o.id,
        title: o.title,
        status: o.status,
        dueOn: o.dueOn,
        dischargedOn: o.dischargedOn,
        smsReference: o.smsReference,
        employee: emp ? { forename: emp.forename, surname: emp.surname } : null
      };
    });
}

export function demoDischargeObligation(
  id: string,
  payload: { smsReference?: string; waivedReason?: string }
): { status: "discharged" | "waived"; workingDaysLate: number; note: string } | "not_found" | "conflict" {
  const s = state();
  const obligation = s.obligations.find((o) => o.id === id);
  if (!obligation) return "not_found";
  if (obligation.status !== "open") return "conflict";

  const emp = s.employees.find((e) => e.id === obligation.employeeId);
  const nation = emp?.nation ?? "england-and-wales";
  const today = assertIsoDate(new Date().toISOString().slice(0, 10));
  const dueOn = assertIsoDate(obligation.dueOnIso);
  const workingDaysLate = -Math.min(0, workingDaysBetween(today, dueOn, nation));

  if (payload.smsReference) {
    obligation.status = "discharged";
    obligation.smsReference = payload.smsReference;
  } else {
    obligation.status = "waived";
    obligation.waivedReason = payload.waivedReason ?? null;
  }
  obligation.dischargedOn = new Date();

  return {
    status: obligation.status,
    workingDaysLate,
    note:
      workingDaysLate > 0
        ? `Recorded as reported ${workingDaysLate} working ${workingDaysLate === 1 ? "day" : "days"} after the deadline.`
        : "Recorded as reported within the deadline."
  };
}

export function demoListLeaves(): DemoLeaveRecord[] {
  return [...state().leaves];
}

export function demoAddLeave(input: {
  employeeId: string;
  leaveType: "annual" | "sick" | "unauthorised";
  startDate: string;
  endDate: string;
  notes: string;
}): { leave: DemoLeaveRecord; obligationsCreated: Obligation[] } | null {
  const emp = demoGetEmployeeRecord(input.employeeId);
  if (!emp) return null;

  const start = assertIsoDate(input.startDate);
  const end = assertIsoDate(input.endDate);
  const days = Math.max(1, workingDaysBetween(start, end, emp.nation) + 1);
  const leave: DemoLeaveRecord = {
    id: nextId("demo-leave"),
    employeeId: emp.id,
    employeeName: `${emp.forename} ${emp.surname}`,
    leaveType: input.leaveType,
    startDate: start,
    endDate: end,
    workingDays: days,
    status: input.leaveType === "unauthorised" ? "approved" : "pending",
    notes: input.notes.trim()
  };
  state().leaves.unshift(leave);

  let obligationsCreated: Obligation[] = [];
  if (input.leaveType === "unauthorised") {
    const today = assertIsoDate(new Date().toISOString().slice(0, 10));
    obligationsCreated = deriveObligations(
      {
        kind: "absence_recorded",
        on: today,
        startDate: start,
        endDate: end,
        isAuthorised: false
      },
      toEmployeeContext(emp),
      today
    );
    pushDerivedObligations(obligationsCreated);
  }

  return { leave, obligationsCreated };
}

export function demoUpdateLeaveStatus(id: string, status: "approved" | "declined"): DemoLeaveRecord | null {
  const leave = state().leaves.find((l) => l.id === id);
  if (!leave) return null;
  leave.status = status;
  return leave;
}

export function demoListTimesheets(): DemoTimesheetRecord[] {
  return [...state().timesheets];
}

export function demoAddTimesheet(input: {
  employeeId: string;
  project: string;
  date: string;
  hours: number;
}): DemoTimesheetRecord | null {
  const emp = demoGetEmployeeRecord(input.employeeId);
  if (!emp) return null;
  const entry: DemoTimesheetRecord = {
    id: nextId("demo-ts"),
    employeeId: emp.id,
    employeeName: `${emp.forename} ${emp.surname}`,
    project: input.project.trim(),
    date: assertIsoDate(input.date),
    hours: input.hours,
    status: "submitted"
  };
  state().timesheets.unshift(entry);
  return entry;
}

export function demoListAnnouncements(): DemoAnnouncementRecord[] {
  return [...state().announcements];
}

export function demoAddAnnouncement(input: { title: string; body: string }): DemoAnnouncementRecord {
  const record: DemoAnnouncementRecord = {
    id: nextId("demo-ann"),
    title: input.title.trim(),
    body: input.body.trim(),
    createdAtIso: new Date().toISOString().slice(0, 10)
  };
  state().announcements.unshift(record);
  return record;
}

export function demoSamplePence(pounds: number): Pence {
  return pence(poundsToPence(pounds));
}
