import type { IsoDate, Nation } from "@vw/workdays";

/**
 * THE SHARED EMPLOYEE RECORD.
 *
 * One record serves three regulators. Modules add facets; no module ever
 * defines its own person. This is not a data-modelling convenience — the
 * cross-module obligation detection in @vw/obligations is the entire
 * competitive claim, and a duplicated employee record destroys it silently.
 *
 * Enforced by an architectural test: no other package may declare a type
 * with both `employmentStartDate` and `payrollId`.
 */

export type Pence = number & { readonly __brand: "Pence" };
export const pence = (n: number): Pence => {
  if (!Number.isInteger(n)) throw new TypeError(`Money must be whole pence, got ${n}`);
  return n as Pence;
};
export const poundsToPence = (p: number): Pence => pence(Math.round(p * 100));
export const formatMoney = (p: Pence, opts?: { showPence?: boolean }): string =>
  new Intl.NumberFormat("en-GB", {
    style: "currency", currency: "GBP",
    minimumFractionDigits: opts?.showPence ? 2 : 0,
    maximumFractionDigits: opts?.showPence ? 2 : 0
  }).format(p / 100);

export type EmployerId = string & { readonly __brand: "EmployerId" };
export type EmployeeId = string & { readonly __brand: "EmployeeId" };
export type OrganisationId = string & { readonly __brand: "OrganisationId" };

export type EmploymentStatus = "pending" | "active" | "left";
export type ContractType =
  | "permanent" | "fixed_term" | "casual" | "zero_hours" | "agency" | "apprentice";

/** The core record. Facets below attach to it by id. */
export interface Employee {
  id: EmployeeId;
  employerId: EmployerId;
  payrollId: string;
  forename: string;
  surname: string;
  dateOfBirth: IsoDate;
  email: string | null;
  postcode: string | null;
  /** Which nation's bank holidays and employment rules apply. */
  nation: Nation;
  employmentStartDate: IsoDate;
  /** Differs from the start date after a TUPE transfer or re-engagement,
   *  and unfair dismissal qualifying periods turn on it. */
  continuousServiceDate: IsoDate;
  leavingDate: IsoDate | null;
  status: EmploymentStatus;
  jobTitle: string;
  contractType: ContractType;
  contractedHoursPerWeek: number;
  annualSalaryPence: Pence;
  workLocation: string;
  statementOfParticularsIssuedOn: IsoDate | null;
}

export const fullName = (e: Pick<Employee, "forename" | "surname">) => `${e.forename} ${e.surname}`;

// ── Sponsor facet ──────────────────────────────────────────────────────
export type SponsorRoute =
  | "skilled_worker" | "health_and_care" | "global_business_mobility"
  | "temporary_worker" | "scale_up" | "other";

export interface SponsoredWorkerFacet {
  employeeId: EmployeeId;
  route: SponsorRoute;
  cosReference: string;
  /** What the CoS says. Divergence from the live record is reportable —
   *  which is only detectable when both are in one system. */
  cosJobTitle: string;
  cosSocCode: string;
  cosSalaryPence: Pence;
  cosHoursPerWeek: number;
  cosWorkLocation: string;
  permissionGrantedOn: IsoDate;
  permissionExpiresOn: IsoDate;
  contactDetailsVerifiedOn: IsoDate | null;
}

// ── Right to work ──────────────────────────────────────────────────────
export type RtwMethod = "manual_document" | "online_share_code" | "idsp_digital";
export type StatutoryExcuse = "none" | "indefinite" | "time_limited";

export interface RightToWorkCheck {
  employeeId: EmployeeId;
  method: RtwMethod;
  performedOn: IsoDate;
  performedByUserId: string;
  /** List A gives an indefinite excuse; List B a time-limited one. */
  listType: "A" | "B" | null;
  outcome: "confirmed" | "not_confirmed";
  statusExpiresOn: IsoDate | null;
  shareCodeLast4: string | null;
  excuse: StatutoryExcuse;
  excuseExpiresOn: IsoDate | null;
  followUpDueOn: IsoDate | null;
  retainUntil: IsoDate | null;
  evidenceKeys: string[];
}

/** True when the check produced a statutory excuse that is still good on `on`. */
export function hasStatutoryExcuse(check: RightToWorkCheck | null, on: IsoDate): boolean {
  if (!check || check.outcome !== "confirmed") return false;
  if (check.excuse === "indefinite") return true;
  if (check.excuse === "time_limited") return check.excuseExpiresOn !== null && check.excuseExpiresOn >= on;
  return false;
}

// ── Absence ────────────────────────────────────────────────────────────
export type AbsenceType =
  | "sickness" | "maternity" | "paternity" | "adoption" | "shared_parental"
  | "parental_bereavement" | "unpaid_parental" | "compassionate"
  | "jury_service" | "unauthorised" | "other";

export interface Absence {
  id: string;
  employeeId: EmployeeId;
  type: AbsenceType;
  startDate: IsoDate;
  endDate: IsoDate;
  isAuthorised: boolean;
  notes: string | null;
}

/** The whole employee, as the obligation engine needs to see them. */
export interface EmployeeContext {
  employee: Employee;
  sponsored: SponsoredWorkerFacet | null;
  rightToWork: RightToWorkCheck | null;
}

export const isSponsored = (c: EmployeeContext): boolean =>
  c.sponsored !== null && c.employee.status !== "left";
