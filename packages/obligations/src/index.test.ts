import { describe, expect, it } from "vitest";
import type { EmployeeContext, EmployeeId, EmployerId, Pence } from "@vw/core";
import { poundsToPence } from "@vw/core";
import { assertIsoDate } from "@vw/workdays";
import { complianceScore, deriveObligations, deriveStandingObligations } from "./index.js";

const d = (s: string) => assertIsoDate(s);
const TODAY = d("2026-09-04");

function ctx(over: Partial<EmployeeContext> = {}, sponsored = true): EmployeeContext {
  const base: EmployeeContext = {
    employee: {
      id: "emp_1" as EmployeeId,
      employerId: "empr_1" as EmployerId,
      payrollId: "0001",
      forename: "Aditi", surname: "Raman",
      dateOfBirth: d("1992-05-14"),
      email: "a@example.test", postcode: "LS1 1AA",
      nation: "england-and-wales",
      employmentStartDate: d("2024-03-14"),
      continuousServiceDate: d("2024-03-14"),
      leavingDate: null,
      status: "active",
      jobTitle: "Senior Care Worker",
      contractType: "permanent",
      contractedHoursPerWeek: 37.5,
      annualSalaryPence: poundsToPence(28000),
      workLocation: "Northgate House, Leeds",
      statementOfParticularsIssuedOn: d("2024-03-14")
    },
    sponsored: sponsored ? {
      employeeId: "emp_1" as EmployeeId,
      route: "skilled_worker",
      cosReference: "C2G8H4LM71",
      cosJobTitle: "Senior Care Worker",
      cosSocCode: "6136",
      cosSalaryPence: poundsToPence(28000),
      cosHoursPerWeek: 37.5,
      cosWorkLocation: "Northgate House, Leeds",
      permissionGrantedOn: d("2024-03-14"),
      permissionExpiresOn: d("2029-03-14"),
      contactDetailsVerifiedOn: d("2026-08-01")
    } : null,
    rightToWork: {
      employeeId: "emp_1" as EmployeeId,
      method: "online_share_code",
      performedOn: d("2024-03-11"),
      performedByUserId: "usr_1",
      listType: null,
      outcome: "confirmed",
      statusExpiresOn: null,
      shareCodeLast4: "4QP1",
      excuse: "indefinite",
      excuseExpiresOn: null,
      followUpDueOn: null,
      retainUntil: null,
      evidenceKeys: []
    }
  };
  return { ...base, ...over };
}

describe("UKVI-RPT-SALARY — the flagship cross-module rule", () => {
  it("raises a duty when the new salary diverges from the CoS", () => {
    const [o] = deriveObligations(
      { kind: "salary_changed", on: d("2026-08-28"), fromPence: poundsToPence(28000), toPence: poundsToPence(29400) },
      ctx(), TODAY);
    expect(o?.ruleId).toBe("UKVI-RPT-SALARY");
    // 10 working days from Fri 28 Aug, skipping the Summer bank holiday on 31 Aug.
    expect(o?.dueOn).toBe("2026-09-14");
    expect(o?.workingDaysAllowed).toBe(10);
  });

  it("names the skipped bank holiday in the trace, so the deadline is auditable", () => {
    const [o] = deriveObligations(
      { kind: "salary_changed", on: d("2026-08-28"), fromPence: poundsToPence(28000), toPence: poundsToPence(29400) },
      ctx(), TODAY);
    const deadline = o?.trace.find((t) => t.step === "deadline");
    expect(deadline?.detail).toContain("Summer bank holiday");
  });

  it("raises nothing when the salary still matches the CoS", () => {
    expect(deriveObligations(
      { kind: "salary_changed", on: d("2026-08-28"), fromPence: poundsToPence(27000), toPence: poundsToPence(28000) },
      ctx(), TODAY)).toHaveLength(0);
  });

  it("raises nothing for a worker who is not sponsored — the same action, a different obligation", () => {
    expect(deriveObligations(
      { kind: "salary_changed", on: d("2026-08-28"), fromPence: poundsToPence(28000), toPence: poundsToPence(29400) },
      ctx({}, false), TODAY)).toHaveLength(0);
  });
});

describe("UKVI-RPT-ABSENCE — threshold behaviour", () => {
  it("does not report at exactly the threshold", () => {
    expect(deriveObligations(
      { kind: "absence_recorded", on: d("2026-08-24"), startDate: d("2026-08-10"), endDate: d("2026-08-24"), isAuthorised: false },
      ctx(), TODAY)).toHaveLength(0);
  });
  it("reports one working day over the threshold", () => {
    const [o] = deriveObligations(
      { kind: "absence_recorded", on: d("2026-08-25"), startDate: d("2026-08-10"), endDate: d("2026-08-25"), isAuthorised: false },
      ctx(), TODAY);
    expect(o?.ruleId).toBe("UKVI-RPT-ABSENCE");
  });
  it("never reports authorised absence, however long", () => {
    expect(deriveObligations(
      { kind: "absence_recorded", on: d("2026-08-25"), startDate: d("2026-06-01"), endDate: d("2026-08-25"), isAuthorised: true },
      ctx(), TODAY)).toHaveLength(0);
  });
});

describe("UKVI-RPT-LEAVER", () => {
  it("always reports a sponsored leaver", () => {
    const [o] = deriveObligations(
      { kind: "employment_ended", on: d("2026-09-01"), reason: "Resignation" }, ctx(), TODAY);
    expect(o?.ruleId).toBe("UKVI-RPT-LEAVER");
    expect(o?.dueOn).toBe("2026-09-15");
  });
  it("never reports a non-sponsored leaver", () => {
    expect(deriveObligations(
      { kind: "employment_ended", on: d("2026-09-01"), reason: "Resignation" }, ctx({}, false), TODAY)
    ).toHaveLength(0);
  });
});

describe("other reportable changes", () => {
  it("reports a job title diverging from the CoS", () => {
    const [o] = deriveObligations(
      { kind: "job_title_changed", on: d("2026-09-01"), from: "Senior Care Worker", to: "Team Leader" }, ctx(), TODAY);
    expect(o?.ruleId).toBe("UKVI-RPT-JOBTITLE");
  });
  it("ignores a job title change back to the CoS value", () => {
    expect(deriveObligations(
      { kind: "job_title_changed", on: d("2026-09-01"), from: "Team Leader", to: "Senior Care Worker" }, ctx(), TODAY)
    ).toHaveLength(0);
  });
  it("reports any location change", () => {
    const [o] = deriveObligations(
      { kind: "location_changed", on: d("2026-09-01"), from: "Northgate House", to: "Riverside Lodge" }, ctx(), TODAY);
    expect(o?.ruleId).toBe("UKVI-RPT-LOCATION");
  });
  it("reports hours diverging from the CoS", () => {
    const [o] = deriveObligations(
      { kind: "hours_changed", on: d("2026-09-01"), from: 37.5, to: 30 }, ctx(), TODAY);
    expect(o?.ruleId).toBe("UKVI-RPT-HOURS");
  });
});

describe("ERA-STATEMENT — an HR duty, not a UKVI one", () => {
  it("is raised for every new starter, sponsored or not", () => {
    const sponsoredStart = deriveObligations({ kind: "employment_started", on: d("2026-09-01") }, ctx(), TODAY);
    const plainStart = deriveObligations({ kind: "employment_started", on: d("2026-09-01") }, ctx({}, false), TODAY);
    expect(sponsoredStart[0]?.ruleId).toBe("ERA-STATEMENT");
    expect(plainStart[0]?.ruleId).toBe("ERA-STATEMENT");
  });
  it("is due on day one", () => {
    const [o] = deriveObligations({ kind: "employment_started", on: d("2026-09-01") }, ctx(), TODAY);
    expect(o?.dueOn).toBe("2026-09-01");
  });
});

describe("standing obligations", () => {
  it("blocks when no right to work check is on file, and quotes the penalty", () => {
    const os = deriveStandingObligations(ctx({ rightToWork: null }), TODAY);
    const rtw = os.find((o) => o.ruleId === "RTW-BEFORE-START");
    expect(rtw?.severity).toBe("blocking");
    expect(rtw?.detail).toContain("£45,000");
  });

  it("warns on a live time-limited excuse and blocks once it has lapsed", () => {
    const timeLimited = (expires: string) => ctx({
      rightToWork: {
        ...ctx().rightToWork!, excuse: "time_limited",
        statusExpiresOn: d(expires), excuseExpiresOn: d(expires), followUpDueOn: d(expires)
      }
    });
    expect(deriveStandingObligations(timeLimited("2026-10-27"), TODAY)
      .find((o) => o.ruleId === "RTW-FOLLOWUP")?.severity).toBe("warning");
    expect(deriveStandingObligations(timeLimited("2026-08-01"), TODAY)
      .find((o) => o.ruleId === "RTW-FOLLOWUP")?.severity).toBe("blocking");
  });

  it("raises contact re-verification as it comes due", () => {
    const due = ctx({ sponsored: { ...ctx().sponsored!, contactDetailsVerifiedOn: d("2025-09-10") } });
    expect(deriveStandingObligations(due, TODAY).some((o) => o.ruleId === "UKVI-VERIFY-CONTACT")).toBe(true);
  });

  it("raises nothing for a leaver", () => {
    expect(deriveStandingObligations(
      ctx({ employee: { ...ctx().employee, status: "left", leavingDate: d("2026-08-01") }, rightToWork: null }), TODAY
    )).toHaveLength(0);
  });
});

describe("purity", () => {
  it("returns identical results for identical inputs", () => {
    const call = () => deriveObligations(
      { kind: "salary_changed", on: d("2026-08-28"), fromPence: poundsToPence(28000), toPence: poundsToPence(29400) },
      ctx(), TODAY);
    expect(JSON.stringify(call())).toBe(JSON.stringify(call()));
  });
  it("does not mutate its inputs", () => {
    const c = ctx();
    const before = JSON.stringify(c);
    deriveObligations({ kind: "employment_ended", on: d("2026-09-01"), reason: "Resignation" }, c, TODAY);
    expect(JSON.stringify(c)).toBe(before);
  });
});

describe("complianceScore", () => {
  it("is 100 with nothing outstanding", () => {
    expect(complianceScore([], TODAY, "england-and-wales").score).toBe(100);
  });
  it("penalises a blocking obligation hardest", () => {
    const os = deriveStandingObligations(ctx({ rightToWork: null }), TODAY);
    const s = complianceScore(os, TODAY, "england-and-wales");
    expect(s.blocking).toBe(1);
    expect(s.score).toBe(75);
  });
});
