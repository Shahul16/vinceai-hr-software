import type Stripe from "stripe";
import { withBillingWebhookContext } from "@vw/db";
import { extractMeteredItemId, stripe, toBillingEvent } from "@vw/billing";
import { reportPeriodUsage } from "./billing-service";
import { logEvent } from "./logger";

export interface StripeWebhookDeps {
  retrieveSubscription?: (subscriptionId: string) => Promise<Stripe.Subscription>;
  reportPeriodUsageFn?: typeof reportPeriodUsage;
}

export async function processStripeBillingEvent(
  event: Stripe.Event,
  deps?: StripeWebhookDeps
): Promise<{ received: true; duplicate?: true }> {
  const billing = toBillingEvent(event);

  const alreadyProcessed = await withBillingWebhookContext((tx) =>
    tx.processedWebhookEvent.findUnique({ where: { id: event.id }, select: { id: true } })
  );
  if (alreadyProcessed) {
    return { received: true, duplicate: true };
  }

  let resolvedOrganisationId: string | null = null;
  const retrieveSub = deps?.retrieveSubscription ?? ((id: string) => stripe().subscriptions.retrieve(id));
  const reportUsageForSub = deps?.reportPeriodUsageFn ?? reportPeriodUsage;

  if (billing.type === "subscription_activated" && billing.subscriptionId && billing.organisationId) {
    resolvedOrganisationId = billing.organisationId;
    let meteredItemId: string | null = null;
    let periodStart = new Date();
    let periodEnd = new Date(Date.now() + 30 * 86_400_000);
    let stripeStatus: string = "active";

    try {
      const liveSub = await retrieveSub(billing.subscriptionId);
      meteredItemId = extractMeteredItemId(liveSub.items?.data);
      periodStart = new Date(liveSub.current_period_start * 1000);
      periodEnd = new Date(liveSub.current_period_end * 1000);
      stripeStatus = liveSub.status;
    } catch (err) {
      logEvent("warn", "billing.webhook.subscription_retrieve_failed", {
        subscriptionId: billing.subscriptionId,
        error: err
      });
    }

    await withBillingWebhookContext((tx) =>
      tx.subscription.upsert({
        where: { stripeSubscriptionId: billing.subscriptionId },
        create: {
          organisationId: billing.organisationId,
          planKey: billing.planKey,
          stripeCustomerId: billing.customerId,
          stripeSubscriptionId: billing.subscriptionId,
          stripeMeteredItemId: meteredItemId,
          status: stripeStatus as never,
          currentPeriodStart: periodStart,
          currentPeriodEnd: periodEnd
        },
        update: {
          status: stripeStatus as never,
          planKey: billing.planKey,
          currentPeriodStart: periodStart,
          currentPeriodEnd: periodEnd,
          ...(meteredItemId ? { stripeMeteredItemId: meteredItemId } : {}),
          firstFailedPaymentOn: null,
          accessLevel: "full"
        }
      })
    );
  } else {
    await withBillingWebhookContext(async (tx) => {
      switch (billing.type) {
        case "subscription_updated": {
          resolvedOrganisationId = billing.organisationId;
          const existing = await tx.subscription.findUnique({
            where: { stripeSubscriptionId: billing.subscriptionId },
            select: { id: true, organisationId: true }
          });

          if (existing) {
            resolvedOrganisationId = existing.organisationId;
            await tx.subscription.update({
              where: { id: existing.id },
              data: {
                status: billing.status as never,
                currentPeriodStart: new Date(billing.currentPeriodStart * 1000),
                currentPeriodEnd: new Date(billing.currentPeriodEnd * 1000),
                cancelAtPeriodEnd: billing.cancelAtPeriodEnd,
                ...(billing.planKey ? { planKey: billing.planKey } : {}),
                ...(billing.meteredItemId ? { stripeMeteredItemId: billing.meteredItemId } : {})
              }
            });
          } else if (billing.organisationId && billing.planKey) {
            await tx.subscription.create({
              data: {
                organisationId: billing.organisationId,
                planKey: billing.planKey,
                stripeCustomerId: billing.customerId,
                stripeSubscriptionId: billing.subscriptionId,
                stripeMeteredItemId: billing.meteredItemId,
                status: billing.status as never,
                currentPeriodStart: new Date(billing.currentPeriodStart * 1000),
                currentPeriodEnd: new Date(billing.currentPeriodEnd * 1000),
                cancelAtPeriodEnd: billing.cancelAtPeriodEnd
              }
            });
          }
          break;
        }

        case "subscription_cancelled": {
          const sub = await tx.subscription.findUnique({
            where: { stripeSubscriptionId: billing.subscriptionId },
            select: { organisationId: true }
          });
          resolvedOrganisationId = sub?.organisationId ?? null;
          await tx.subscription.updateMany({
            where: { stripeSubscriptionId: billing.subscriptionId },
            data: { status: "canceled", cancelAtPeriodEnd: true }
          });
          break;
        }

        case "payment_succeeded": {
          const sub = await tx.subscription.findFirst({
            where: { stripeCustomerId: billing.customerId },
            select: { organisationId: true }
          });
          resolvedOrganisationId = sub?.organisationId ?? null;
          await tx.subscription.updateMany({
            where: { stripeCustomerId: billing.customerId },
            data: { firstFailedPaymentOn: null, accessLevel: "full", status: "active" }
          });
          break;
        }

        case "payment_failed": {
          const sub = await tx.subscription.findFirst({
            where: { stripeCustomerId: billing.customerId }
          });
          resolvedOrganisationId = sub?.organisationId ?? null;
          if (sub && !sub.firstFailedPaymentOn) {
            await tx.subscription.update({
              where: { id: sub.id },
              data: { firstFailedPaymentOn: new Date(), status: "past_due" }
            });
          }
          break;
        }

        case "mandate_pending": {
          await tx.subscription.updateMany({
            where: { stripeCustomerId: billing.customerId },
            data: { paymentMethod: "bacs_debit", bacsMandateStatus: "pending" }
          });
          break;
        }

        case "mandate_failed": {
          await tx.subscription.updateMany({
            where: { stripeCustomerId: billing.customerId },
            data: { bacsMandateStatus: `failed: ${billing.reason}` }
          });
          break;
        }

        case "invoice_upcoming": {
          if (!billing.subscriptionId) break;
          const sub = await tx.subscription.findUnique({
            where: { stripeSubscriptionId: billing.subscriptionId }
          });
          if (sub) {
            resolvedOrganisationId = sub.organisationId;
            await reportUsageForSub(sub.id);
          }
          break;
        }

        case "dispute_opened":
        case "charge_refunded":
        case "ignored":
          break;
      }
    });
  }

  await withBillingWebhookContext((tx) =>
    tx.processedWebhookEvent.create({
      data: {
        id: event.id,
        type: event.type,
        organisationId: resolvedOrganisationId
      }
    })
  );

  return { received: true };
}
