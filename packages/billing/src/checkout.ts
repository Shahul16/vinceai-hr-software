import type Stripe from "stripe";
import { getPlan, isApprovedLaunchPlan, validateConfiguredPrices, type PlanKey } from "./plans";
import { priceId, stripe } from "./stripe";

/**
 * CHECKOUT — cards and Bacs Direct Debit.
 *
 * Why both, for a UK B2B product at £39–149/month:
 *  - Cards give instant activation, which self-serve signup needs.
 *  - Bacs Direct Debit is what UK businesses expect for a subscription.
 *    It is materially cheaper on larger accounts (roughly 1% capped at £4,
 *    against ~1.5% + 20p uncapped on cards), and it does not expire — card
 *    expiry is one of the largest involuntary churn sources in UK SaaS.
 *
 * Bacs has a mandate setup delay of several working days before the first
 * collection. We therefore start the subscription immediately and let the
 * first collection settle later, rather than making the customer wait —
 * `subscription.payment_behavior` handles this.
 */

export interface CheckoutArgs {
  organisationId: string;
  planKey: PlanKey;
  customerEmail: string;
  stripeCustomerId: string | null;
  successUrl: string;
  cancelUrl: string;
  /** Enable Stripe Tax & tax ID collection only once registered for VAT. */
  enableAutomaticTax?: boolean;
  /** Optional customer-entered promotion code (e.g. FIRST100) pre-validated before checkout. */
  promotionCode?: string;
  /** Bacs eligibility metadata/context (Stripe dynamic payment methods selects enabled methods). */
  allowBacs?: boolean;
  trialDays?: number;
}

export class InvalidPromotionCodeError extends Error {
  constructor(message = "That promotion code is invalid, expired, or has already been claimed.") {
    super(message);
    this.name = "InvalidPromotionCodeError";
  }
}

export class UnapprovedPlanError extends Error {
  constructor(planKey: string) {
    super(`Plan '${planKey}' is not yet available for commercial checkout.`);
    this.name = "UnapprovedPlanError";
  }
}

export class MissingPriceConfigurationError extends Error {
  constructor(missingEnvKeys: string[]) {
    super(`Billing price configuration incomplete (${missingEnvKeys.join(", ")}).`);
    this.name = "MissingPriceConfigurationError";
  }
}

export async function createCheckoutSession(args: CheckoutArgs) {
  if (!isApprovedLaunchPlan(args.planKey)) {
    throw new UnapprovedPlanError(args.planKey);
  }
  const missing = validateConfiguredPrices(args.planKey);
  if (missing.length > 0) {
    throw new MissingPriceConfigurationError(missing);
  }
  const plan = getPlan(args.planKey);
  const s = stripe();

  const lineItems: Array<{ price: string; quantity?: number }> = [];
  if (plan.basePence > 0) lineItems.push({ price: priceId(plan.stripeBasePriceEnv), quantity: 1 });
  // Metered price: attach whenever the tier has overage pricing or explicitly configures one.
  // Quantity is reported as usage at the end of each period, never set here.
  if (plan.perUnitPence > 0 || Boolean(process.env[plan.stripeMeteredPriceEnv])) {
    lineItems.push({ price: priceId(plan.stripeMeteredPriceEnv) });
  }

  let promotionCodeId: string | null = null;
  const trimmedCode = args.promotionCode?.trim();
  if (trimmedCode) {
    const promos = await s.promotionCodes.list({ code: trimmedCode, active: true, limit: 1 });
    const match = promos.data[0];
    if (!match) throw new InvalidPromotionCodeError();
    promotionCodeId = match.id;
  }

  // Omit payment_method_types so Stripe dynamically displays eligible payment
  // methods enabled in the Dashboard (cards, UK Bacs Direct Debit, wallets).
  // Gate automatic_tax and tax_id_collection on VAT registration status so
  // pre-registration accounts do not attempt Stripe Tax calls prematurely.
  const enableTax = args.enableAutomaticTax === true;

  // Built up conditionally rather than assigning `undefined`: with
  // exactOptionalPropertyTypes, an explicit undefined is not the same as
  // an absent key, and Stripe rejects the difference.
  const params: Stripe.Checkout.SessionCreateParams = {
    mode: "subscription",
    line_items: lineItems,
    // B2B: collect the business name and address for compliant UK invoicing.
    billing_address_collection: "required",
    ...(enableTax
      ? {
          tax_id_collection: { enabled: true },
          automatic_tax: { enabled: true }
        }
      : {}),
    subscription_data: {
      metadata: { organisationId: args.organisationId, planKey: args.planKey },
      ...(args.trialDays === undefined ? {} : { trial_period_days: args.trialDays })
    },
    metadata: { organisationId: args.organisationId, planKey: args.planKey },
    success_url: args.successUrl,
    cancel_url: args.cancelUrl,
    ...(promotionCodeId
      ? { discounts: [{ promotion_code: promotionCodeId }] }
      : { allow_promotion_codes: true })
  };

  if (args.stripeCustomerId) {
    params.customer = args.stripeCustomerId;
    // Only valid alongside an existing customer.
    params.customer_update = { address: "auto", name: "auto" };
  } else {
    params.customer_email = args.customerEmail;
  }

  return s.checkout.sessions.create(params);
}

/** Stripe-hosted billing portal: change plan, update payment method, download invoices. */
export async function createPortalSession(stripeCustomerId: string, returnUrl: string) {
  return stripe().billingPortal.sessions.create({ customer: stripeCustomerId, return_url: returnUrl });
}
