import { describe, expect, it } from "vitest";
import { assertIsoDate } from "@vw/workdays";
import { assessRightToWorkCheck as assessCheck, type RtwInput } from "./right-to-work.js";

const d = (s: string) => assertIsoDate(s);
const ON = d("2026-09-05");

const base: RtwInput = {
  method: "online_share_code",
  performedOn: d("2026-01-10"),
  outcome: "confirmed",
  listType: null,
  statusExpiresOn: null,
  shareCodeLast4: "4QP1",
  evidenceKeys: []
};

describe("statutory excuse", () => {
  it("an indefinite status gives an indefinite excuse with no follow-up", () => {
    const a = assessCheck(base, d("2026-01-15"), null, ON);
    expect(a.excuse).toBe("indefinite");
    expect(a.followUpDueOn).toBeNull();
  });

  it("List B gives a time-limited excuse and schedules the follow-up", () => {
    const a = assessCheck(
      { ...base, listType: "B", statusExpiresOn: d("2027-03-31") },
      d("2026-01-15"), null, ON
    );
    expect(a.excuse).toBe("time_limited");
    expect(a.excuseExpiresOn).toBe("2027-03-31");
    expect(a.followUpDueOn).toBe("2027-03-31");
  });

  it("an expiry date alone makes the excuse time-limited, even without List B", () => {
    const a = assessCheck({ ...base, statusExpiresOn: d("2027-01-01") }, d("2026-01-15"), null, ON);
    expect(a.excuse).toBe("time_limited");
  });

  it("an unconfirmed check gives no excuse at all", () => {
    const a = assessCheck({ ...base, outcome: "not_confirmed" }, d("2026-01-15"), null, ON);
    expect(a.excuse).toBe("none");
    expect(a.retainUntil).toBeNull();
  });
});

describe("the late-check warning", () => {
  it("warns when the check was performed after employment began", () => {
    // The most common and most expensive right-to-work mistake: the excuse
    // does not cover the period before the check.
    const a = assessCheck({ ...base, performedOn: d("2026-02-01") }, d("2026-01-15"), null, ON);
    expect(a.warnings.join(" ")).toMatch(/after employment began/i);
    expect(a.warnings.join(" ")).toMatch(/not before it/i);
  });

  it("does not warn when the check was performed before the start date", () => {
    expect(assessCheck({ ...base, performedOn: d("2026-01-10") }, d("2026-01-15"), null, ON).warnings)
      .toHaveLength(0);
  });

  it("still records the check when it was late — it warns, it does not refuse", () => {
    const a = assessCheck({ ...base, performedOn: d("2026-02-01") }, d("2026-01-15"), null, ON);
    expect(a.excuse).toBe("indefinite");
  });

  it("asks for the expiry date when a time-limited check is missing one", () => {
    const a = assessCheck({ ...base, listType: "B", statusExpiresOn: null }, d("2026-01-15"), null, ON);
    expect(a.warnings.join(" ")).toMatch(/needs the date/i);
  });
});

describe("retention", () => {
  it("is employment end + 2 years — different from every other period in the schema", () => {
    const a = assessCheck(base, d("2026-01-15"), d("2026-08-31"), ON);
    expect(a.retainUntil).toBe("2028-08-31");
  });

  it("stays open while the person is still employed", () => {
    expect(assessCheck(base, d("2026-01-15"), null, ON).retainUntil).toBeNull();
  });

  it("handles a leap-day leaving date without shifting the year", () => {
    expect(assessCheck(base, d("2026-01-15"), d("2028-02-29"), ON).retainUntil).toMatch(/^2030-03-0?1|2030-02-28|2030-03-01$/);
  });
});
