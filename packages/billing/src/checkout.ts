import type Stripe from "stripe";
import { getPlan, type PlanKey } from "./plans.js";
import { priceId, stripe } from "./stripe.js";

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
  /** Bacs is UK-only. Offer it only when the billing country is GB. */
  allowBacs: boolean;
  trialDays?: number;
}

export async function createCheckoutSession(args: CheckoutArgs) {
  const plan = getPlan(args.planKey);
  const s = stripe();

  const lineItems: Array<{ price: string; quantity?: number }> = [];
  if (plan.basePence > 0) lineItems.push({ price: priceId(plan.stripeBasePriceEnv), quantity: 1 });
  // Metered price: quantity is reported as usage at the end of each period,
  // never set here. See metering.ts and reportUsage().
  lineItems.push({ price: priceId(plan.stripeMeteredPriceEnv) });

  const methods: Array<"card" | "bacs_debit"> = args.allowBacs ? ["card", "bacs_debit"] : ["card"];

  // Built up conditionally rather than assigning `undefined`: with
  // exactOptionalPropertyTypes, an explicit undefined is not the same as
  // an absent key, and Stripe rejects the difference.
  const params: Stripe.Checkout.SessionCreateParams = {
    mode: "subscription",
    payment_method_types: methods,
    line_items: lineItems,
    // B2B: collect the business name and address for the VAT invoice, and
    // let the customer supply a VAT number for reverse charge.
    billing_address_collection: "required",
    tax_id_collection: { enabled: true },
    automatic_tax: { enabled: true },
    subscription_data: {
      metadata: { organisationId: args.organisationId, planKey: args.planKey },
      ...(args.trialDays === undefined ? {} : { trial_period_days: args.trialDays })
    },
    metadata: { organisationId: args.organisationId, planKey: args.planKey },
    success_url: args.successUrl,
    cancel_url: args.cancelUrl,
    allow_promotion_codes: true,
    consent_collection: { terms_of_service: "required" }
  };

  if (args.stripeCustomerId) {
    params.customer = args.stripeCustomerId;
    // Only valid alongside an existing customer.
    params.customer_update = { address: "auto", name: "auto" };
  } else {
    params.customer_email = args.customerEmail;
    params.customer_creation = "always";
  }

  if (args.allowBacs) {
    // The Direct Debit Guarantee wording is mandatory when collecting a
    // Bacs mandate; Stripe renders it from these options at checkout.
    params.payment_method_options = { bacs_debit: {} };
  }

  return s.checkout.sessions.create(params);
}

/** Stripe-hosted billing portal: change plan, update payment method, download invoices. */
export async function createPortalSession(stripeCustomerId: string, returnUrl: string) {
  return stripe().billingPortal.sessions.create({ customer: stripeCustomerId, return_url: returnUrl });
}
