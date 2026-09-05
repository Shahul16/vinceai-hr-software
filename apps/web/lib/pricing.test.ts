import { describe, expect, it } from "vitest";
import { planList, subtotalPence } from "@vw/billing";

/**
 * Guards on the commercial promises. These are marketing claims that live
 * on the pricing page, so they get tests — a promise the code contradicts
 * is worse than no promise.
 */
describe("commercial promises", () => {
  it("no plan charges per admin user — every metered unit is a worker or employee", () => {
    for (const p of planList()) {
      expect(["sponsored_worker", "active_employee"]).toContain(p.meteredUnit);
    }
  });

  it("sponsor plans meter sponsored workers, not employees", () => {
    for (const p of planList().filter((x) => x.module === "sponsor")) {
      expect(p.meteredUnit).toBe("sponsored_worker");
    }
  });

  it("every plan has a published price — nothing is quote-only", () => {
    for (const p of planList()) {
      expect(p.basePence).toBeGreaterThanOrEqual(0);
      expect(p.perUnitPence).toBeGreaterThanOrEqual(0);
      expect(Number.isInteger(p.basePence)).toBe(true);
      expect(Number.isInteger(p.perUnitPence)).toBe(true);
    }
  });

  it("prices increase monotonically with headcount within a plan", () => {
    for (const p of planList()) {
      let prev = -1;
      for (const n of [0, 1, 5, 10, 25, 50, 100]) {
        if (p.maxUnits !== null && n > p.maxUnits) continue;
        const cost = subtotalPence(p, n);
        expect(cost).toBeGreaterThanOrEqual(prev);
        prev = cost;
      }
    }
  });
});
