import { describe, expect, it } from "vitest";
import { getBillingRules, getEmploymentRules, getImmigrationRules, loadedVersions, RulesError } from "./index.js";
import { immigrationRules } from "./schema.js";

describe("rule loading", () => {
  it("loads every domain and every value carries provenance", () => {
    const imm = getImmigrationRules("2026-09-04");
    expect(imm.ukviReportingWorkingDays.value).toBe(10);
    expect(imm.ukviReportingWorkingDays.sourceUrl).toMatch(/^https:\/\/www\.gov\.uk/);
    expect(imm.ukviReportingWorkingDays.verifiedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(imm.ukviReportingWorkingDays.verifiedBy).toBeTruthy();
  });

  it("rejects a rule set whose value has no source — the whole point of the schema", () => {
    const noSource = {
      domain: "immigration", version: "bad", effectiveFrom: "2026-01-01", effectiveTo: null,
      approvedBy: ["x"], approvedOn: "2026-01-01",
      ukviReportingWorkingDays: { value: 10 }
    };
    expect(immigrationRules.safeParse(noSource).success).toBe(false);
  });

  it("refuses to guess when no rule set is in force on the date", () => {
    expect(() => getImmigrationRules("2020-01-01")).toThrow(RulesError);
    expect(() => getImmigrationRules("2020-01-01")).toThrow(/No immigration rule set in force/);
  });

  it("exposes the loaded versions for the as-at stamp", () => {
    const v = loadedVersions();
    expect(v.map((x) => x.domain).sort()).toEqual(["billing", "employment", "immigration"]);
  });
});

describe("statutory values used by billing and the UI", () => {
  it("UK VAT is 20% expressed in basis points", () => {
    expect(getBillingRules("2026-09-04").ukVatRateBasisPoints.value).toBe(2000);
  });
  it("civil penalties are held in pence, not pounds", () => {
    const r = getImmigrationRules("2026-09-04");
    expect(r.civilPenaltyFirstBreachPence.value).toBe(45_000_00);
    expect(r.civilPenaltyRepeatBreachPence.value).toBe(60_000_00);
  });
  it("tribunal limit reflects the October 2026 extension", () => {
    expect(getEmploymentRules("2026-09-04").tribunalTimeLimitMonths.value).toBe(6);
  });
});
