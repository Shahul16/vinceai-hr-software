import type Stripe from "stripe";
import { stripe } from "./stripe";

/**
 * Stripe webhooks. Two rules govern this file:
 *
 *  1. VERIFY THE SIGNATURE FIRST, always, on the RAW body. An unverified
 *     webhook is an unauthenticated request that can grant a subscription.
 *  2. BE IDEMPOTENT. Stripe retries, and a duplicate delivery must not
 *     activate a plan twice or send a second dunning email. The caller
 *     records `event.id` and drops anything already seen.
 */

export type BillingEvent =
  | { type: "subscription_activated"; organisationId: string; planKey: string; subscriptionId: string; customerId: string; currentPeriodEnd: number }
  | { type: "subscription_updated"; subscriptionId: string; planKey: string | null; status: string; currentPeriodEnd: number }
  | { type: "subscription_cancelled"; subscriptionId: string; endsAt: number }
  | { type: "payment_succeeded"; invoiceId: string; customerId: string; amountPaidPence: number }
  | { type: "payment_failed"; invoiceId: string; customerId: string; attemptCount: number; nextAttemptAt: number | null; reason: string }
  | { type: "mandate_pending"; customerId: string; setupIntentId: string }
  | { type: "mandate_failed"; customerId: string; reason: string }
  | { type: "dispute_opened"; chargeId: string; amountPence: number }
  | { type: "charge_refunded"; chargeId: string; amountRefundedPence: number }
  | { type: "invoice_upcoming"; subscriptionId: string | null; customerId: string }
  | { type: "ignored"; stripeType: string };

export function verifyAndParse(rawBody: string | Buffer, signature: string): Stripe.Event {
  const secret = process.env["STRIPE_WEBHOOK_SECRET"];
  if (!secret) throw new Error("STRIPE_WEBHOOK_SECRET is not set");
  return stripe().webhooks.constructEvent(rawBody, signature, secret);
}

export function toBillingEvent(event: Stripe.Event): BillingEvent {
  switch (event.type) {
    case "checkout.session.completed": {
      const s = event.data.object as Stripe.Checkout.Session;
      const customerId = typeof s.customer === "string" ? s.customer : (s.customer?.id ?? "");
      // Delayed-notification methods (such as Bacs Direct Debit) complete checkout
      // while payment_status is still "unpaid"; wait for async_payment_succeeded.
      if (s.payment_status === "unpaid" && !s.subscription) {
        return { type: "mandate_pending", customerId, setupIntentId: s.id };
      }
      return {
        type: "subscription_activated",
        organisationId: s.metadata?.["organisationId"] ?? "",
        planKey: s.metadata?.["planKey"] ?? "",
        subscriptionId: typeof s.subscription === "string" ? s.subscription : (s.subscription?.id ?? ""),
        customerId,
        currentPeriodEnd: 0
      };
    }
    case "checkout.session.async_payment_succeeded": {
      const s = event.data.object as Stripe.Checkout.Session;
      return {
        type: "subscription_activated",
        organisationId: s.metadata?.["organisationId"] ?? "",
        planKey: s.metadata?.["planKey"] ?? "",
        subscriptionId: typeof s.subscription === "string" ? s.subscription : (s.subscription?.id ?? ""),
        customerId: typeof s.customer === "string" ? s.customer : (s.customer?.id ?? ""),
        currentPeriodEnd: 0
      };
    }
    case "checkout.session.async_payment_failed": {
      const s = event.data.object as Stripe.Checkout.Session;
      return {
        type: "mandate_failed",
        customerId: typeof s.customer === "string" ? s.customer : (s.customer?.id ?? ""),
        reason: "Async checkout payment failed"
      };
    }
    case "customer.subscription.updated": {
      const sub = event.data.object as Stripe.Subscription;
      return {
        type: "subscription_updated",
        subscriptionId: sub.id,
        planKey: sub.metadata?.["planKey"] ?? null,
        status: sub.status,
        currentPeriodEnd: sub.current_period_end
      };
    }
    case "customer.subscription.deleted": {
      const sub = event.data.object as Stripe.Subscription;
      return { type: "subscription_cancelled", subscriptionId: sub.id, endsAt: sub.ended_at ?? sub.current_period_end };
    }
    case "invoice.paid": {
      const inv = event.data.object as Stripe.Invoice;
      return {
        type: "payment_succeeded", invoiceId: inv.id ?? "",
        customerId: typeof inv.customer === "string" ? inv.customer : (inv.customer?.id ?? ""),
        amountPaidPence: inv.amount_paid
      };
    }
    case "invoice.payment_failed": {
      const inv = event.data.object as Stripe.Invoice;
      return {
        type: "payment_failed", invoiceId: inv.id ?? "",
        customerId: typeof inv.customer === "string" ? inv.customer : (inv.customer?.id ?? ""),
        attemptCount: inv.attempt_count ?? 1,
        nextAttemptAt: inv.next_payment_attempt ?? null,
        reason: inv.last_finalization_error?.message ?? "Payment failed"
      };
    }
    // Bacs mandates take several working days to set up. The customer is on
    // the plan during that window; we surface the state rather than blocking.
    case "setup_intent.created":
    case "setup_intent.requires_action": {
      const si = event.data.object as Stripe.SetupIntent;
      return {
        type: "mandate_pending",
        customerId: typeof si.customer === "string" ? si.customer : (si.customer?.id ?? ""),
        setupIntentId: si.id
      };
    }
    case "setup_intent.setup_failed": {
      const si = event.data.object as Stripe.SetupIntent;
      return {
        type: "mandate_failed",
        customerId: typeof si.customer === "string" ? si.customer : (si.customer?.id ?? ""),
        reason: si.last_setup_error?.message ?? "Direct Debit mandate could not be set up"
      };
    }
    case "charge.dispute.created": {
      const d = event.data.object as Stripe.Dispute;
      return { type: "dispute_opened", chargeId: typeof d.charge === "string" ? d.charge : d.charge.id, amountPence: d.amount };
    }
    case "charge.refunded": {
      const c = event.data.object as Stripe.Charge;
      return { type: "charge_refunded", chargeId: c.id, amountRefundedPence: c.amount_refunded };
    }
    case "invoice.upcoming": {
      const inv = event.data.object as Stripe.Invoice;
      return {
        type: "invoice_upcoming",
        subscriptionId: typeof inv.subscription === "string" ? inv.subscription : (inv.subscription?.id ?? null),
        customerId: typeof inv.customer === "string" ? inv.customer : (inv.customer?.id ?? "")
      };
    }
    default:
      return { type: "ignored", stripeType: event.type };
  }
}
