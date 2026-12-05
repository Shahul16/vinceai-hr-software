import { type Pence, pence } from "@vw/core";

/**
 * THE PRICE BOOK. All figures are EXCLUSIVE of VAT, in pence.
 *
 * UK B2B convention is to advertise ex-VAT; VAT is added at checkout and
 * shown separately on the invoice. Displaying an inc-VAT price to a
 * business buyer makes us look more expensive than we are.
 *
 * Two commercial promises are encoded here rather than left to marketing:
 *  1. Unlimited admin users on every tier. Competitors price per seat,
 *     which charges a customer more for adding an administrator while
 *     charging nothing for doubling the sponsored workforce that actually
 *     creates the risk. We price the unit of risk.
 *  2. Billed on units ACTIVE IN THE PERIOD, never peak headcount.
 *     See metering.ts — this is enforced in code, not just promised.
 */

export type ModuleKey = "sponsor" | "people" | "payroll";
export type PlanKey =
  | "sponsor_essential" | "sponsor_growth" | "sponsor_scale"
  | "people_core" | "people_complete"
  | "payroll_starter" | "payroll_standard" | "payroll_pro"
  | "bundle_complete";

/** What a plan counts. Sponsor plans count sponsored workers; the rest
 *  count active employees. Getting this wrong overcharges the customer. */
export type MeteredUnit = "sponsored_worker" | "active_employee";

export interface Plan {
  key: PlanKey;
  module: ModuleKey | "bundle";
  name: string;
  description: string;
  /** Fixed monthly fee, ex-VAT. */
  basePence: Pence;
  /** Annual fee shown when the pricing page is switched to yearly billing. */
  annualBasePence?: Pence;
  meteredUnit: MeteredUnit;
  /** Units included in the base fee before per-unit charging starts. */
  includedUnits: number;
  perUnitPence: Pence;
  /** Null = no upper bound. Beyond this, the customer should be on the next tier. */
  maxUnits: number | null;
  features: string[];
  /** Stripe Price ids, injected from env so the same code runs in test and live. */
  stripeBasePriceEnv: string;
  stripeMeteredPriceEnv: string;
}

export const PLANS: Record<PlanKey, Plan> = {
  sponsor_essential: {
    key: "sponsor_essential", module: "sponsor", name: "Essential",
    description: "For growing sponsors with up to 5 sponsored workers.",
    basePence: pence(2400), annualBasePence: pence(24000), meteredUnit: "sponsored_worker",
    includedUnits: 5, perUnitPence: pence(0), maxUnits: 5,
    features: [
      "Up to 5 sponsored workers",
      "Unlimited admin users (directors, HR & Key Personnel)",
      "Appendix D record register & PDF/CSV pack",
      "Right-to-Work & eVisa share code tracking",
      "10-day & 20-day UKVI SMS deadline alerts",
      "14-day free trial"
    ],
    stripeBasePriceEnv: "STRIPE_PRICE_SPONSOR_ESSENTIAL_BASE",
    stripeMeteredPriceEnv: "STRIPE_PRICE_SPONSOR_ESSENTIAL_METERED"
  },
  sponsor_growth: {
    key: "sponsor_growth", module: "sponsor", name: "Growth",
    description: "For active teams with up to 20 sponsored workers.",
    basePence: pence(4500), annualBasePence: pence(45000), meteredUnit: "sponsored_worker",
    includedUnits: 20, perUnitPence: pence(0), maxUnits: 20,
    features: [
      "Up to 20 sponsored workers",
      "Everything in Essential",
      "Automatic salary vs CoS divergence detection",
      "10-consecutive-day unauthorised absence alerts",
      "Inspection-ready Appendix D audit pack exports",
      "Priority UK product support"
    ],
    stripeBasePriceEnv: "STRIPE_PRICE_SPONSOR_GROWTH_BASE",
    stripeMeteredPriceEnv: "STRIPE_PRICE_SPONSOR_GROWTH_METERED"
  },
  sponsor_scale: {
    key: "sponsor_scale", module: "sponsor", name: "Scale",
    description: "For larger sponsors with 21 to 50+ workers.",
    basePence: pence(6900), annualBasePence: pence(69000), meteredUnit: "sponsored_worker",
    includedUnits: 50, perUnitPence: pence(150), maxUnits: null,
    features: [
      "50 sponsored workers included (£1.50/extra active worker)",
      "Everything in Growth",
      "Multi-employer & multi-licence records",
      "Billed on active workers, never peak headcount",
      "Dedicated UK account support"
    ],
    stripeBasePriceEnv: "STRIPE_PRICE_SPONSOR_SCALE_BASE",
    stripeMeteredPriceEnv: "STRIPE_PRICE_SPONSOR_SCALE_METERED"
  },
  people_core: {
    key: "people_core", module: "people", name: "People Core",
    description: "HR records, absence and holiday.",
    basePence: pence(2500), meteredUnit: "active_employee",
    includedUnits: 0, perUnitPence: pence(250), maxUnits: null,
    features: ["Employee records", "Statements of particulars", "Absence and holiday", "Employee self-service", "Unlimited admin users"],
    stripeBasePriceEnv: "STRIPE_PRICE_PEOPLE_CORE_BASE",
    stripeMeteredPriceEnv: "STRIPE_PRICE_PEOPLE_CORE_METERED"
  },
  people_complete: {
    key: "people_complete", module: "people", name: "People Complete",
    description: "Adds policies, cases and the compliance calendar.",
    basePence: pence(4900), meteredUnit: "active_employee",
    includedUnits: 0, perUnitPence: pence(350), maxUnits: null,
    features: ["Everything in Core", "Policy library with review prompts", "Acas-structured case management", "Compliance calendar"],
    stripeBasePriceEnv: "STRIPE_PRICE_PEOPLE_COMPLETE_BASE",
    stripeMeteredPriceEnv: "STRIPE_PRICE_PEOPLE_COMPLETE_METERED"
  },
  payroll_starter: {
    key: "payroll_starter", module: "payroll", name: "Payroll Starter",
    description: "1 to 5 employees.",
    basePence: pence(0), meteredUnit: "active_employee",
    includedUnits: 0, perUnitPence: pence(400), maxUnits: 5,
    features: ["PAYE and NI", "RTI submissions", "Payslips", "Auto-enrolment assessment"],
    stripeBasePriceEnv: "STRIPE_PRICE_PAYROLL_STARTER_BASE",
    stripeMeteredPriceEnv: "STRIPE_PRICE_PAYROLL_STARTER_METERED"
  },
  payroll_standard: {
    key: "payroll_standard", module: "payroll", name: "Payroll Standard",
    description: "6 to 50 employees.",
    basePence: pence(1500), meteredUnit: "active_employee",
    includedUnits: 0, perUnitPence: pence(400), maxUnits: 50,
    features: ["Everything in Starter", "Payrolled benefits in kind", "Journal export", "Pension file submission"],
    stripeBasePriceEnv: "STRIPE_PRICE_PAYROLL_STANDARD_BASE",
    stripeMeteredPriceEnv: "STRIPE_PRICE_PAYROLL_STANDARD_METERED"
  },
  payroll_pro: {
    key: "payroll_pro", module: "payroll", name: "Payroll Pro",
    description: "51 to 250 employees.",
    basePence: pence(4500), meteredUnit: "active_employee",
    includedUnits: 0, perUnitPence: pence(350), maxUnits: 250,
    features: ["Everything in Standard", "API access", "SSO", "Approval workflows", "Multi-entity"],
    stripeBasePriceEnv: "STRIPE_PRICE_PAYROLL_PRO_BASE",
    stripeMeteredPriceEnv: "STRIPE_PRICE_PAYROLL_PRO_METERED"
  },
  bundle_complete: {
    key: "bundle_complete", module: "bundle", name: "Workforce Complete",
    description: "Sponsor, People and Payroll on one employee record.",
    basePence: pence(9900), meteredUnit: "active_employee",
    includedUnits: 0, perUnitPence: pence(650), maxUnits: null,
    features: [
      "Everything in every module",
      "Cross-module obligation detection — the salary change that is also a Home Office report",
      "One employee record across all three regulators",
      "Unlimited admin users"
    ],
    stripeBasePriceEnv: "STRIPE_PRICE_BUNDLE_BASE",
    stripeMeteredPriceEnv: "STRIPE_PRICE_BUNDLE_METERED"
  }
};

export type ApprovedLaunchPlanKey = "sponsor_essential" | "sponsor_growth" | "sponsor_scale";

export const APPROVED_LAUNCH_PLAN_KEYS: readonly ApprovedLaunchPlanKey[] = [
  "sponsor_essential",
  "sponsor_growth",
  "sponsor_scale"
] as const;

const APPROVED_SET = new Set<string>(APPROVED_LAUNCH_PLAN_KEYS);

export function isApprovedLaunchPlan(key: string): key is ApprovedLaunchPlanKey {
  return APPROVED_SET.has(key);
}

export function validateConfiguredPrices(planKey: ApprovedLaunchPlanKey, envSource: Record<string, string | undefined> = process.env): string[] {
  const plan = getPlan(planKey);
  const missing: string[] = [];
  if (plan.basePence > 0) {
    const base = envSource[plan.stripeBasePriceEnv];
    if (!base || !base.startsWith("price_")) {
      missing.push(plan.stripeBasePriceEnv);
    }
  }
  if (plan.perUnitPence > 0) {
    const metered = envSource[plan.stripeMeteredPriceEnv];
    if (!metered || !metered.startsWith("price_")) {
      missing.push(plan.stripeMeteredPriceEnv);
    }
  }
  return missing;
}

export const planList = (): Plan[] => Object.values(PLANS);

export const approvedLaunchPlans = (): Plan[] =>
  APPROVED_LAUNCH_PLAN_KEYS.map((key) => PLANS[key]);

export function getPlan(key: PlanKey): Plan {
  const p = PLANS[key];
  if (!p) throw new Error(`Unknown plan: ${key}`);
  return p;
}

/** Monthly subtotal ex-VAT for a plan at a given unit count. */
export function subtotalPence(plan: Plan, units: number): Pence {
  if (units < 0) throw new RangeError("Unit count cannot be negative");
  const billable = Math.max(0, units - plan.includedUnits);
  return pence(plan.basePence + billable * plan.perUnitPence);
}

/**
 * Recommend the cheapest plan in a module for a given unit count.
 * Used to tell a customer they are on the wrong tier — proactively, before
 * they work it out from an invoice, which is how trust is built in SaaS.
 */
export function recommendPlan(module: ModuleKey, units: number): Plan {
  const candidates = planList()
    .filter((p) => p.module === module && (p.maxUnits === null || units <= p.maxUnits))
    .sort((a, b) => subtotalPence(a, units) - subtotalPence(b, units));
  const best = candidates[0];
  if (!best) {
    const fallback = planList().filter((p) => p.module === module).sort((a, b) => b.basePence - a.basePence)[0];
    if (!fallback) throw new Error(`No plans for module ${module}`);
    return fallback;
  }
  return best;
}
