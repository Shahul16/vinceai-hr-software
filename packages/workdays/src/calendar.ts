import raw from "./data/bank-holidays.json" with { type: "json" };
import { type IsoDate, type Nation, WorkdayError } from "./types.js";

type Entry = { date: string; title: string };
type Calendar = Record<string, Record<string, Entry[]>>;

const DATA = raw as unknown as Calendar;
const ISO_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** Bank holidays by nation, as a Set of ISO dates, plus the years covered. */
const byNation = new Map<Nation, { days: Map<string, string>; years: Set<number> }>();

for (const nation of ["england-and-wales", "scotland", "northern-ireland"] as const) {
  const years = DATA[nation] ?? {};
  const days = new Map<string, string>();
  const covered = new Set<number>();
  for (const [year, entries] of Object.entries(years)) {
    covered.add(Number(year));
    for (const e of entries) days.set(e.date, e.title);
  }
  byNation.set(nation, { days, years: covered });
}

export function assertIsoDate(value: string): IsoDate {
  if (!ISO_RE.test(value)) {
    throw new WorkdayError("INVALID_DATE", `Not an ISO date (YYYY-MM-DD): ${value}`);
  }
  const d = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value) {
    throw new WorkdayError("INVALID_DATE", `Not a real calendar date: ${value}`);
  }
  return value as IsoDate;
}

export function toDate(iso: IsoDate): Date {
  return new Date(`${iso}T00:00:00Z`);
}

export function toIso(d: Date): IsoDate {
  return d.toISOString().slice(0, 10) as IsoDate;
}

export function addCalendarDays(iso: IsoDate, n: number): IsoDate {
  return toIso(new Date(toDate(iso).getTime() + n * 86_400_000));
}

export function bankHolidayTitle(iso: IsoDate, nation: Nation): string | undefined {
  return byNation.get(nation)?.days.get(iso);
}

export function coveredYears(nation: Nation): number[] {
  return [...(byNation.get(nation)?.years ?? [])].sort();
}

/**
 * Coverage guard. GOV.UK publishes bank holidays about two years ahead.
 * Computing past the end of the loaded data would silently treat unknown
 * bank holidays as working days and return a deadline that is too early —
 * the customer would believe they had longer than they do.
 *
 * We refuse instead. Failing loudly is always cheaper than a wrong deadline.
 */
export function assertCovered(iso: IsoDate, nation: Nation): void {
  const year = Number(iso.slice(0, 4));
  const years = coveredYears(nation);
  const min = years[0];
  const max = years[years.length - 1];
  if (min === undefined || max === undefined) {
    throw new WorkdayError("OUT_OF_COVERAGE", `No bank holiday data loaded for ${nation}.`);
  }
  if (year < min || year > max) {
    throw new WorkdayError(
      "OUT_OF_COVERAGE",
      `${iso} is outside loaded bank holiday coverage for ${nation} (${min}-${max}). ` +
        `Refresh packages/workdays/src/data/bank-holidays.json from www.gov.uk/bank-holidays.json ` +
        `rather than computing a deadline that could be wrong.`
    );
  }
}
