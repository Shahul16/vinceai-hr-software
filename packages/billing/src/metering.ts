import { type Pence, pence } from "@vw/core";
import type { IsoDate } from "@vw/workdays";
import { getPlan, subtotalPence, type MeteredUnit, type Plan, type PlanKey } from "./plans.js";

/**
 * METERING — where the commercial promise becomes code.
 *
 * Doc 02: "Billed on active employees and currently sponsored workers in
 * the period, never on peak historical headcount." That is a direct attack
 * on a competitor's billing model, so it cannot be a marketing line that
 * the implementation quietly contradicts.
 *
 * We therefore bill on units active on the LAST DAY of the period. A worker
 * who joined and left inside one month is not billed; a worker who left on
 * the 3rd is not billed for that month. This is deliberately generous and
 * deliberately simple — a customer can verify it by counting their own
 * people, which is the property that makes a bill trustworthy.
 */

export interface BillableUnit {
  id: string;
  /** Null = still employed / still sponsored. */
  activeFrom: IsoDate;
  activeTo: IsoDate | null;
  unit: MeteredUnit;
}

export interface UsagePeriod {
  periodStart: IsoDate;
  periodEnd: IsoDate;
}

export interface UsageResult {
  unit: MeteredUnit;
  /** What we bill: active on the last day of the period. */
  billableUnits: number;
  /** Everyone who was active at any point — shown for transparency only. */
  everActiveInPeriod: number;
  /** The highest simultaneous count. Shown so the customer can SEE that we
   *  did not bill it, which is the point of publishing the number at all. */
  peakInPeriod: number;
  ids: string[];
}

export function calculateUsage(units: BillableUnit[], period: UsagePeriod, unit: MeteredUnit): UsageResult {
  const relevant = units.filter((u) => u.unit === unit);

  const activeOn = (u: BillableUnit, date: IsoDate) =>
    u.activeFrom <= date && (u.activeTo === null || u.activeTo >= date);

  const overlapsPeriod = (u: BillableUnit) =>
    u.activeFrom <= period.periodEnd && (u.activeTo === null || u.activeTo >= period.periodStart);

  const billable = relevant.filter((u) => activeOn(u, period.periodEnd));
  const everActive = relevant.filter(overlapsPeriod);

  // Peak: the largest number simultaneously active on any day in the period.
  // Computed from the boundary dates only, never day-by-day.
  const boundaries = new Set<string>([period.periodStart, period.periodEnd]);
  for (const u of everActive) {
    if (u.activeFrom >= period.periodStart && u.activeFrom <= period.periodEnd) boundaries.add(u.activeFrom);
    if (u.activeTo && u.activeTo >= period.periodStart && u.activeTo <= period.periodEnd) boundaries.add(u.activeTo);
  }
  let peak = 0;
  for (const day of boundaries) {
    const n = relevant.filter((u) => activeOn(u, day as IsoDate)).length;
    if (n > peak) peak = n;
  }

  return {
    unit,
    billableUnits: billable.length,
    everActiveInPeriod: everActive.length,
    peakInPeriod: peak,
    ids: billable.map((u) => u.id).sort()
  };
}

export interface LineItem {
  description: string;
  quantity: number;
  unitPricePence: Pence;
  amountPence: Pence;
}

export interface DraftInvoice {
  planKey: PlanKey;
  period: UsagePeriod;
  usage: UsageResult;
  lines: LineItem[];
  netPence: Pence;
  /** Plain-English explanation of what was billed, shown on the invoice.
   *  A bill a customer cannot check is a bill they will dispute. */
  explanation: string;
  /** Set when the customer would be cheaper on a different tier. */
  betterPlan: { key: PlanKey; savesPence: Pence } | null;
}

export function buildDraftInvoice(
  planKey: PlanKey, units: BillableUnit[], period: UsagePeriod, allPlans: Plan[]
): DraftInvoice {
  const plan = getPlan(planKey);
  const usage = calculateUsage(units, period, plan.meteredUnit);
  const lines: LineItem[] = [];

  if (plan.basePence > 0) {
    lines.push({
      description: `${plan.name} — monthly subscription`,
      quantity: 1, unitPricePence: plan.basePence, amountPence: plan.basePence
    });
  }

  const billableOverIncluded = Math.max(0, usage.billableUnits - plan.includedUnits);
  if (billableOverIncluded > 0 && plan.perUnitPence > 0) {
    const unitLabel = plan.meteredUnit === "sponsored_worker" ? "sponsored worker" : "employee";
    lines.push({
      description:
        `${billableOverIncluded} × ${unitLabel}` +
        (plan.includedUnits > 0 ? ` (${plan.includedUnits} included in the plan)` : ""),
      quantity: billableOverIncluded,
      unitPricePence: plan.perUnitPence,
      amountPence: pence(billableOverIncluded * plan.perUnitPence)
    });
  }

  const netPence = subtotalPence(plan, usage.billableUnits);

  const unitLabel = plan.meteredUnit === "sponsored_worker" ? "sponsored workers" : "employees";
  const explanation =
    `Billed for ${usage.billableUnits} ${unitLabel} active on ${period.periodEnd}. ` +
    (usage.peakInPeriod > usage.billableUnits
      ? `Your peak during the period was ${usage.peakInPeriod} — we do not bill peak headcount. `
      : "") +
    (usage.everActiveInPeriod > usage.billableUnits
      ? `${usage.everActiveInPeriod - usage.billableUnits} left during the period and were not charged.`
      : "");

  // Proactively flag a cheaper tier rather than waiting to be asked.
  let betterPlan: DraftInvoice["betterPlan"] = null;
  for (const candidate of allPlans) {
    if (candidate.module !== plan.module || candidate.key === plan.key) continue;
    if (candidate.maxUnits !== null && usage.billableUnits > candidate.maxUnits) continue;
    const alt = subtotalPence(candidate, usage.billableUnits);
    if (alt < netPence && (betterPlan === null || netPence - alt > betterPlan.savesPence)) {
      betterPlan = { key: candidate.key, savesPence: pence(netPence - alt) };
    }
  }

  return { planKey, period, usage, lines, netPence, explanation, betterPlan };
}
