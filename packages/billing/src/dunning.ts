import type { IsoDate } from "@vw/workdays";

/**
 * DUNNING — what happens when a payment fails.
 *
 * Bacs Direct Debit fails differently from a card. A card decline is often
 * transient (limit, fraud rule) and a retry works. A Bacs failure is usually
 * structural — the mandate was cancelled, the account closed, the details
 * were wrong — and retrying the same mandate will fail identically. The two
 * need different sequences, and treating a cancelled mandate like a soft
 * card decline wastes a week of a customer's grace period.
 *
 * The product principle: never cut off access to compliance records over a
 * payment problem without warning. A customer locked out mid-audit will
 * never return, and their Home Office deadlines do not pause because their
 * card expired.
 */

export type PaymentMethodKind = "card" | "bacs_debit";
export type DunningAction =
  | { action: "retry"; afterDays: number; notify: "none" | "email" }
  | { action: "notify_only"; notify: "email"; message: string }
  | { action: "request_new_mandate"; message: string }
  | { action: "restrict_write"; message: string }
  | { action: "suspend"; message: string };

export interface DunningStep {
  dayOffset: number;
  step: DunningAction;
}

const READ_ONLY_PROMISE =
  "Your records stay readable and your evidence packs keep working. " +
  "We will not lock you out of compliance data over a payment problem.";

/** Card: retry, because most card failures are transient. */
export const CARD_SEQUENCE: DunningStep[] = [
  { dayOffset: 0,  step: { action: "retry", afterDays: 0, notify: "email" } },
  { dayOffset: 3,  step: { action: "retry", afterDays: 3, notify: "email" } },
  { dayOffset: 7,  step: { action: "retry", afterDays: 7, notify: "email" } },
  { dayOffset: 14, step: { action: "notify_only", notify: "email",
      message: `Final reminder before your account becomes read-only. ${READ_ONLY_PROMISE}` } },
  { dayOffset: 21, step: { action: "restrict_write",
      message: `Your account is read-only until payment succeeds. ${READ_ONLY_PROMISE}` } },
  { dayOffset: 45, step: { action: "suspend",
      message: "Account suspended. Your data is retained and exportable for 90 days." } }
];

/** Bacs: do not retry a broken mandate — ask for a new one immediately. */
export const BACS_SEQUENCE: DunningStep[] = [
  { dayOffset: 0,  step: { action: "request_new_mandate",
      message: "Your Direct Debit could not be collected. Please set up a new mandate or pay by card." } },
  { dayOffset: 4,  step: { action: "notify_only", notify: "email",
      message: "We still cannot collect your Direct Debit. Setting up a new mandate takes a few working days." } },
  { dayOffset: 10, step: { action: "notify_only", notify: "email",
      message: `Final reminder before your account becomes read-only. ${READ_ONLY_PROMISE}` } },
  { dayOffset: 21, step: { action: "restrict_write",
      message: `Your account is read-only until payment succeeds. ${READ_ONLY_PROMISE}` } },
  { dayOffset: 45, step: { action: "suspend",
      message: "Account suspended. Your data is retained and exportable for 90 days." } }
];

export function sequenceFor(method: PaymentMethodKind): DunningStep[] {
  return method === "bacs_debit" ? BACS_SEQUENCE : CARD_SEQUENCE;
}

/** The step due today for a failure that began on `firstFailedOn`. */
export function currentStep(
  method: PaymentMethodKind, firstFailedOn: IsoDate, today: IsoDate
): DunningStep | null {
  const days = Math.floor(
    (new Date(`${today}T00:00:00Z`).getTime() - new Date(`${firstFailedOn}T00:00:00Z`).getTime()) / 86_400_000
  );
  if (days < 0) return null;
  const seq = sequenceFor(method);
  let due: DunningStep | null = null;
  for (const s of seq) if (s.dayOffset <= days) due = s;
  return due;
}

/** Access level implied by the dunning state. Read is NEVER removed while
 *  the account exists — see the product principle above. */
export function accessLevel(step: DunningStep | null): "full" | "read_only" | "suspended" {
  if (!step) return "full";
  if (step.step.action === "suspend") return "suspended";
  if (step.step.action === "restrict_write") return "read_only";
  return "full";
}
