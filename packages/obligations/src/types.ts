import type { EmployeeId, Pence } from "@vw/core";
import type { IsoDate } from "@vw/workdays";

/** Every rule has a stable id. Ids appear in the UI, in audit records and
 *  in support conversations, so they never change once shipped. */
export type RuleId =
  | "UKVI-RPT-SALARY" | "UKVI-RPT-LEAVER" | "UKVI-RPT-ABSENCE"
  | "UKVI-RPT-LOCATION" | "UKVI-RPT-JOBTITLE" | "UKVI-RPT-NOSHOW"
  | "UKVI-RPT-HOURS" | "UKVI-VERIFY-CONTACT"
  | "RTW-BEFORE-START" | "RTW-FOLLOWUP"
  | "ERA-STATEMENT";

export type ObligationSeverity = "blocking" | "critical" | "warning" | "informational";

/** A change to the record. The engine turns these into obligations. */
export type DomainChange =
  | { kind: "salary_changed"; on: IsoDate; fromPence: Pence; toPence: Pence }
  | { kind: "job_title_changed"; on: IsoDate; from: string; to: string }
  | { kind: "location_changed"; on: IsoDate; from: string; to: string }
  | { kind: "hours_changed"; on: IsoDate; from: number; to: number }
  | { kind: "employment_ended"; on: IsoDate; reason: string }
  | { kind: "employment_started"; on: IsoDate }
  | { kind: "did_not_start"; on: IsoDate }
  | { kind: "absence_recorded"; on: IsoDate; startDate: IsoDate; endDate: IsoDate; isAuthorised: boolean }
  | { kind: "right_to_work_recorded"; on: IsoDate };

/** One step of the reasoning, so any obligation can answer "why?". */
export interface TraceStep {
  step: "input" | "check" | "compute" | "rule" | "deadline" | "source";
  detail: string;
}

export interface Obligation {
  ruleId: RuleId;
  severity: ObligationSeverity;
  title: string;
  detail: string;
  employeeId: EmployeeId;
  createdOn: IsoDate;
  dueOn: IsoDate;
  /** Null for obligations with no working-day window (e.g. day-one duties). */
  workingDaysAllowed: number | null;
  /** How the customer discharges it. We never submit on their behalf. */
  action: string;
  trace: TraceStep[];
  rulesVersion: string;
}
