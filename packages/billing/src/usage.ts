import type { IsoDate } from "@vw/workdays";
import { calculateUsage, type BillableUnit } from "./metering.js";
import { getPlan, type PlanKey } from "./plans.js";
import { stripe } from "./stripe.js";

/**
 * Report metered usage to Stripe at the end of each billing period.
 *
 * `action: "set"` (not "increment") is deliberate: reporting is idempotent,
 * so a retry after a network failure cannot double-bill the customer. A
 * duplicated usage record is a real charge on a real business.
 */
export async function reportUsage(args: {
  subscriptionItemId: string;
  planKey: PlanKey;
  units: BillableUnit[];
  periodStart: IsoDate;
  periodEnd: IsoDate;
  idempotencyKey: string;
}) {
  const plan = getPlan(args.planKey);
  const usage = calculateUsage(args.units, { periodStart: args.periodStart, periodEnd: args.periodEnd }, plan.meteredUnit);
  const billable = Math.max(0, usage.billableUnits - plan.includedUnits);

  await stripe().subscriptionItems.createUsageRecord(
    args.subscriptionItemId,
    {
      quantity: billable,
      timestamp: Math.floor(new Date(`${args.periodEnd}T23:59:59Z`).getTime() / 1000),
      action: "set"
    },
    { idempotencyKey: args.idempotencyKey }
  );

  return usage;
}
