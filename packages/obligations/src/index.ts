import {
  formatMoney, hasStatutoryExcuse, isSponsored,
  type EmployeeContext, type Pence
} from "@vw/core";
import { getEmploymentRules, getImmigrationRules } from "@vw/rules";
import {
  addWorkingDays, assertIsoDate, bankHolidaysBetween, workingDaysBetween,
  type IsoDate, type Nation
} from "@vw/workdays";
import type { DomainChange, Obligation, RuleId, TraceStep } from "./types.js";

export * from "./types.js";
export * from "./right-to-work.js";

const SMS_ACTION =
  "Report via the Sponsorship Management System, then record the SMS reference here as evidence.";

/**
 * THE CROSS-MODULE OBLIGATION ENGINE.
 *
 * Pure: no database, no network, no clock, no randomness. Every date is an
 * explicit input. The same (change, context, date) always yields the same
 * obligations — which is what makes a historic decision reproducible and
 * an audit answerable years later.
 *
 * This is the package that makes Vince Workforce one product rather than
 * three. A salary change is a payroll event, an HR event AND a Home Office
 * reporting duty; only a system holding all three records can see the third.
 */
export function deriveObligations(
  change: DomainChange,
  context: EmployeeContext,
  today: IsoDate
): Obligation[] {
  const imm = getImmigrationRules(today);
  const emp = getEmploymentRules(today);
  const { employee, sponsored } = context;
  const nation = employee.nation;
  const out: Obligation[] = [];

  const reportingDays = imm.ukviReportingWorkingDays.value;

  /** Build a UKVI reporting duty with a working-day deadline and full trace. */
  const ukviDuty = (
    ruleId: RuleId, title: string, detail: string, checks: TraceStep[]
  ): void => {
    const dueOn = addWorkingDays(change.on, reportingDays, nation);
    const skipped = bankHolidaysBetween(change.on, dueOn, nation);
    out.push({
      ruleId,
      severity: "critical",
      title,
      detail,
      employeeId: employee.id,
      createdOn: change.on,
      dueOn,
      workingDaysAllowed: reportingDays,
      action: SMS_ACTION,
      rulesVersion: imm.version,
      trace: [
        ...checks,
        { step: "rule", detail: `${ruleId} — reportable change to a sponsored worker` },
        {
          step: "deadline",
          detail:
            `addWorkingDays(${change.on}, ${reportingDays}, ${nation}) = ${dueOn}` +
            (skipped.length
              ? ` (skipped ${skipped.map((h) => `${h.date} ${h.title}`).join(", ")})`
              : " (no bank holidays in range)")
        },
        { step: "source", detail: imm.ukviReportingWorkingDays.sourceUrl }
      ]
    });
  };

  const sponsoredNow = isSponsored(context);

  switch (change.kind) {
    // ── Salary: reportable only when it diverges from the CoS ───────────
    case "salary_changed": {
      if (!sponsoredNow || !sponsored) break;
      if (change.toPence === sponsored.cosSalaryPence) break;
      ukviDuty(
        "UKVI-RPT-SALARY",
        `Change of salary — ${employee.forename} ${employee.surname}`,
        `${formatMoney(change.fromPence)} → ${formatMoney(change.toPence)}, ` +
          `CoS states ${formatMoney(sponsored.cosSalaryPence)}`,
        [
          { step: "input", detail: `salary ${formatMoney(change.fromPence)} → ${formatMoney(change.toPence)} on ${change.on}` },
          { step: "check", detail: "worker is sponsored and still employed" },
          { step: "check", detail: `new salary ≠ CoS salary (${formatMoney(sponsored.cosSalaryPence)}) → divergence` }
        ]
      );
      break;
    }

    case "job_title_changed": {
      if (!sponsoredNow || !sponsored) break;
      if (change.to === sponsored.cosJobTitle) break;
      ukviDuty(
        "UKVI-RPT-JOBTITLE",
        `Change of job title — ${employee.forename} ${employee.surname}`,
        `"${change.from}" → "${change.to}", CoS states "${sponsored.cosJobTitle}"`,
        [
          { step: "input", detail: `job title changed on ${change.on}` },
          { step: "check", detail: "differs from the CoS — assess whether a new CoS is required" }
        ]
      );
      break;
    }

    case "location_changed": {
      if (!sponsoredNow) break;
      ukviDuty(
        "UKVI-RPT-LOCATION",
        `Change of work location — ${employee.forename} ${employee.surname}`,
        `${change.from} → ${change.to}`,
        [{ step: "input", detail: `work location changed on ${change.on}` }]
      );
      break;
    }

    case "hours_changed": {
      if (!sponsoredNow || !sponsored) break;
      if (change.to === sponsored.cosHoursPerWeek) break;
      ukviDuty(
        "UKVI-RPT-HOURS",
        `Change of working hours — ${employee.forename} ${employee.surname}`,
        `${change.from} → ${change.to} hours/week, CoS states ${sponsored.cosHoursPerWeek}`,
        [
          { step: "input", detail: `contracted hours changed on ${change.on}` },
          { step: "check", detail: "differs from the CoS" }
        ]
      );
      break;
    }

    // ── Leaving: always reportable for a sponsored worker ───────────────
    case "employment_ended": {
      if (!sponsored) break;
      ukviDuty(
        "UKVI-RPT-LEAVER",
        `Employment ended — ${employee.forename} ${employee.surname}`,
        `${change.reason}, last working day ${change.on}`,
        [
          { step: "input", detail: `leaving date ${change.on} (${change.reason})` },
          { step: "check", detail: "worker is sponsored — ending employment is always reportable" }
        ]
      );
      break;
    }

    case "did_not_start": {
      if (!sponsored) break;
      ukviDuty(
        "UKVI-RPT-NOSHOW",
        `Sponsored worker did not start — ${employee.forename} ${employee.surname}`,
        `Expected start ${employee.employmentStartDate}`,
        [{ step: "input", detail: `recorded as not started on ${change.on}` }]
      );
      break;
    }

    // ── Absence: reportable over the threshold, and only unauthorised ───
    case "absence_recorded": {
      if (!sponsoredNow) break;
      if (change.isAuthorised) break;
      const workingDays = workingDaysBetween(change.startDate, change.endDate, nation);
      const threshold = imm.absenceReportThresholdWorkingDays.value;
      if (workingDays <= threshold) break;
      ukviDuty(
        "UKVI-RPT-ABSENCE",
        `Absence over ${threshold} working days — ${employee.forename} ${employee.surname}`,
        `${workingDays} working days unauthorised, ${change.startDate} to ${change.endDate}`,
        [
          { step: "input", detail: `unauthorised absence ${change.startDate} → ${change.endDate}` },
          { step: "compute", detail: `workingDaysBetween = ${workingDays} (weekends and bank holidays excluded)` },
          { step: "check", detail: `${workingDays} > threshold ${threshold} → reportable` }
        ]
      );
      break;
    }

    // ── Starting: a day-one HR duty, not a UKVI one ─────────────────────
    case "employment_started": {
      const dueOn = addWorkingDays(change.on, emp.statementOfParticularsDueDays.value, nation);
      out.push({
        ruleId: "ERA-STATEMENT",
        severity: "critical",
        title: `Written statement of particulars — ${employee.forename} ${employee.surname}`,
        detail: "Every employee is entitled to a written statement on or before their first day.",
        employeeId: employee.id,
        createdOn: change.on,
        dueOn,
        workingDaysAllowed: emp.statementOfParticularsDueDays.value,
        action: "Issue the statement of particulars and record the employee's acknowledgement.",
        rulesVersion: emp.version,
        trace: [
          { step: "input", detail: `employment started ${change.on}` },
          { step: "rule", detail: "ERA-STATEMENT — statement due on or before day one" },
          { step: "deadline", detail: `${dueOn}` },
          { step: "source", detail: emp.statementOfParticularsDueDays.sourceUrl }
        ]
      });
      break;
    }

    case "right_to_work_recorded":
      break;
  }

  return out;
}

/**
 * Standing obligations — the ones that exist because of the record's state
 * rather than because something just changed. Evaluated on a schedule.
 */
export function deriveStandingObligations(
  context: EmployeeContext,
  today: IsoDate
): Obligation[] {
  const imm = getImmigrationRules(today);
  const { employee, sponsored, rightToWork } = context;
  const out: Obligation[] = [];
  if (employee.status === "left") return out;

  // No right to work check on file — blocking, because employing without a
  // statutory excuse risks a civil penalty of up to £45,000 per worker.
  if (!rightToWork || rightToWork.outcome !== "confirmed") {
    out.push({
      ruleId: "RTW-BEFORE-START",
      severity: "blocking",
      title: `No right to work check — ${employee.forename} ${employee.surname}`,
      detail:
        `Employing without a valid check risks a civil penalty of up to ` +
        `${formatMoney(imm.civilPenaltyFirstBreachPence.value as Pence)} per illegal worker ` +
        `(${formatMoney(imm.civilPenaltyRepeatBreachPence.value as Pence)} for a repeat breach).`,
      employeeId: employee.id,
      createdOn: employee.employmentStartDate,
      dueOn: employee.employmentStartDate,
      workingDaysAllowed: null,
      action: "Carry out and record the prescribed right to work check.",
      rulesVersion: imm.version,
      trace: [
        { step: "check", detail: "no confirmed right to work check on file" },
        { step: "rule", detail: "RTW-BEFORE-START — the statutory excuse must be established before employment begins" },
        { step: "source", detail: imm.civilPenaltyFirstBreachPence.sourceUrl }
      ]
    });
  }

  // Time-limited excuse — follow-up before it expires, or the excuse lapses.
  if (rightToWork?.excuse === "time_limited" && rightToWork.followUpDueOn) {
    const expired = !hasStatutoryExcuse(rightToWork, today);
    out.push({
      ruleId: "RTW-FOLLOWUP",
      severity: expired ? "blocking" : "warning",
      title: `Right to work follow-up check — ${employee.forename} ${employee.surname}`,
      detail: expired
        ? `The statutory excuse lapsed on ${rightToWork.excuseExpiresOn}.`
        : `The statutory excuse expires on ${rightToWork.excuseExpiresOn}.`,
      employeeId: employee.id,
      createdOn: rightToWork.performedOn,
      dueOn: rightToWork.followUpDueOn,
      workingDaysAllowed: null,
      action: "Repeat the prescribed check before the excuse expires and record the evidence.",
      rulesVersion: imm.version,
      trace: [
        { step: "check", detail: `excuse type is time_limited, expires ${rightToWork.excuseExpiresOn}` },
        { step: "rule", detail: "RTW-FOLLOWUP" },
        { step: "source", detail: imm.rightToWorkRetentionYearsAfterEmployment.sourceUrl }
      ]
    });
  }

  // Annual re-verification of a sponsored worker's contact details.
  if (sponsored) {
    const months = imm.contactDetailsReverificationMonths.value;
    const last = sponsored.contactDetailsVerifiedOn ?? employee.employmentStartDate;
    const dueDate = new Date(`${last}T00:00:00Z`);
    dueDate.setUTCMonth(dueDate.getUTCMonth() + months);
    const dueOn = assertIsoDate(dueDate.toISOString().slice(0, 10));
    if (dueOn <= addDays(today, 30)) {
      out.push({
        ruleId: "UKVI-VERIFY-CONTACT",
        severity: dueOn < today ? "critical" : "warning",
        title: `Re-verify contact details — ${employee.forename} ${employee.surname}`,
        detail: `Sponsor duty: confirm the worker's address and contact details every ${months} months.`,
        employeeId: employee.id,
        createdOn: last,
        dueOn,
        workingDaysAllowed: null,
        action: "Confirm the worker's current address and contact details, and record the date.",
        rulesVersion: imm.version,
        trace: [
          { step: "check", detail: `last verified ${last}` },
          { step: "deadline", detail: `${months} months later = ${dueOn}` },
          { step: "source", detail: imm.contactDetailsReverificationMonths.sourceUrl }
        ]
      });
    }
  }

  return out;
}

function addDays(iso: IsoDate, n: number): IsoDate {
  return assertIsoDate(new Date(new Date(`${iso}T00:00:00Z`).getTime() + n * 86_400_000).toISOString().slice(0, 10));
}

/**
 * Compliance score from actual state. Deliberately simple and explainable —
 * the UI shows this arithmetic rather than asserting a number, because a
 * score nobody can interrogate is a score nobody trusts.
 */
export function complianceScore(
  obligations: Obligation[],
  today: IsoDate,
  nation: Nation
): { score: number; blocking: number; critical: number; warning: number } {
  let blocking = 0, critical = 0, warning = 0;
  for (const o of obligations) {
    if (o.severity === "blocking") { blocking++; continue; }
    const left = o.workingDaysAllowed === null
      ? Math.round((new Date(`${o.dueOn}T00:00:00Z`).getTime() - new Date(`${today}T00:00:00Z`).getTime()) / 86_400_000)
      : workingDaysBetween(today, o.dueOn, nation);
    if (left < 0 || (o.severity === "critical" && left <= 3)) critical++;
    else warning++;
  }
  const score = Math.max(0, 100 - blocking * 25 - critical * 10 - warning * 3);
  return { score, blocking, critical, warning };
}
