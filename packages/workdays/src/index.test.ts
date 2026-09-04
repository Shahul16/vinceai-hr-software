import { describe, expect, it } from "vitest";
import {
  addWorkingDays, assertIsoDate, bankHolidaysBetween, isWorkingDay,
  WorkdayError, workingDaysBetween
} from "./index.js";

const EW = "england-and-wales" as const;
const d = (s: string) => assertIsoDate(s);

describe("addWorkingDays", () => {
  it.each([
    // [start, days, expected, why]
    ["2026-08-28", 10, "2026-09-14", "skips Summer bank holiday Mon 31 Aug"],
    ["2026-09-01", 10, "2026-09-15", "plain fortnight, no holidays"],
    ["2026-12-22",  5, "2026-12-31", "skips Christmas Day and Boxing Day (obs. 28th)"],
    ["2027-03-24",  3, "2027-03-31", "skips Good Friday and Easter Monday 2027"],
    ["2026-12-28",  3, "2026-12-31", "starts ON a bank holiday and crosses year end"],
    ["2026-05-01",  1, "2026-05-05", "Fri + weekend + Early May bank holiday"],
    ["2026-09-04",  0, "2026-09-04", "zero days is the start date itself"],
  ])("%s + %i working days = %s (%s)", (start, days, expected) => {
    expect(addWorkingDays(d(start), days, EW)).toBe(expected);
  });

  it("rejects a negative or fractional count rather than guessing", () => {
    expect(() => addWorkingDays(d("2026-09-04"), -1, EW)).toThrow(WorkdayError);
    expect(() => addWorkingDays(d("2026-09-04"), 1.5, EW)).toThrow(/non-negative integer/);
  });
});

describe("coverage guard", () => {
  it("refuses a date beyond loaded bank holiday data instead of returning a wrong deadline", () => {
    expect(() => addWorkingDays(d("2029-01-05"), 10, EW)).toThrow(/outside loaded bank holiday coverage/);
  });
  it("refuses when the computation would run past the end of coverage", () => {
    expect(() => addWorkingDays(d("2027-12-20"), 30, EW)).toThrow(WorkdayError);
  });
});

describe("isWorkingDay", () => {
  it.each([
    ["2026-09-04", true,  "an ordinary Friday"],
    ["2026-09-05", false, "Saturday"],
    ["2026-09-06", false, "Sunday"],
    ["2026-08-31", false, "Summer bank holiday"],
    ["2026-12-25", false, "Christmas Day"],
    ["2027-03-29", false, "Easter Monday 2027"],
  ])("%s -> %s (%s)", (iso, expected) => {
    expect(isWorkingDay(d(iso), EW)).toBe(expected);
  });
});

describe("workingDaysBetween", () => {
  it("counts forward exclusive of the start", () => {
    expect(workingDaysBetween(d("2026-09-04"), d("2026-09-14"), EW)).toBe(6);
  });
  it("returns a negative count when overdue, rather than clamping", () => {
    expect(workingDaysBetween(d("2026-09-04"), d("2026-09-01"), EW)).toBe(-3);
  });
  it("returns zero for the same day", () => {
    expect(workingDaysBetween(d("2026-09-04"), d("2026-09-04"), EW)).toBe(0);
  });
  it("is symmetric in magnitude", () => {
    const f = workingDaysBetween(d("2026-08-10"), d("2026-09-10"), EW);
    const b = workingDaysBetween(d("2026-09-10"), d("2026-08-10"), EW);
    expect(f).toBe(-b);
  });
});

describe("assertIsoDate", () => {
  it.each(["2026-13-01", "2026-02-30", "04/09/2026", "2026-9-4", ""])(
    "rejects %s", (bad) => { expect(() => assertIsoDate(bad)).toThrow(WorkdayError); }
  );
  it("accepts a leap day", () => { expect(assertIsoDate("2028-02-29")).toBe("2028-02-29"); });
});

describe("bankHolidaysBetween", () => {
  it("names the holidays skipped, for the audit trail", () => {
    const hs = bankHolidaysBetween(d("2026-12-22"), d("2026-12-31"), EW);
    expect(hs.map((h) => h.title)).toEqual(["Christmas Day", "Boxing Day"]);
  });
});
