import {
  addCalendarDays, assertCovered, assertIsoDate, bankHolidayTitle,
  coveredYears, toDate, toIso
} from "./calendar.js";
import { type IsoDate, type Nation, WorkdayError } from "./types.js";

export { assertIsoDate, bankHolidayTitle, coveredYears, toIso, toDate };
export { WorkdayError };
export type { IsoDate, Nation };

const SATURDAY = 6;
const SUNDAY = 0;

/** True when `iso` is a working day in `nation`: not a weekend, not a bank holiday. */
export function isWorkingDay(iso: IsoDate, nation: Nation): boolean {
  assertCovered(iso, nation);
  const day = toDate(iso).getUTCDay();
  if (day === SATURDAY || day === SUNDAY) return false;
  return bankHolidayTitle(iso, nation) === undefined;
}

/**
 * The date `count` working days after `from`, excluding weekends and the
 * bank holidays of `nation`. The start date itself is never counted — a
 * duty triggered on day zero has its full allowance from the next working
 * day, which is how the 10-working-day UKVI reporting window works.
 */
export function addWorkingDays(from: IsoDate, count: number, nation: Nation): IsoDate {
  if (!Number.isInteger(count) || count < 0) {
    throw new WorkdayError("INVALID_COUNT", `Working-day count must be a non-negative integer, got ${count}`);
  }
  assertCovered(from, nation);
  let cursor = from;
  let counted = 0;
  while (counted < count) {
    cursor = addCalendarDays(cursor, 1);
    assertCovered(cursor, nation);
    if (isWorkingDay(cursor, nation)) counted++;
  }
  return cursor;
}

/**
 * Working days from `a` to `b`, exclusive of `a` and inclusive of `b`.
 * Negative when `b` is before `a` — which is how an overdue duty reports
 * "3 working days overdue" rather than silently clamping to zero.
 */
export function workingDaysBetween(a: IsoDate, b: IsoDate, nation: Nation): number {
  assertCovered(a, nation);
  assertCovered(b, nation);
  if (a === b) return 0;
  const reversed = toDate(a) > toDate(b);
  const start = reversed ? b : a;
  const end = reversed ? a : b;
  let cursor = start;
  let counted = 0;
  while (cursor < end) {
    cursor = addCalendarDays(cursor, 1);
    if (isWorkingDay(cursor, nation)) counted++;
  }
  return reversed ? -counted : counted;
}

/** Every bank holiday skipped between `from` and `to`, for the audit trail. */
export function bankHolidaysBetween(
  from: IsoDate, to: IsoDate, nation: Nation
): Array<{ date: IsoDate; title: string }> {
  const out: Array<{ date: IsoDate; title: string }> = [];
  let cursor = from;
  while (cursor < to) {
    cursor = addCalendarDays(cursor, 1);
    const title = bankHolidayTitle(cursor, nation);
    if (title !== undefined) out.push({ date: cursor, title });
  }
  return out;
}
