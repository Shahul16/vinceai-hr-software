import { NextResponse } from "next/server";
import { prisma } from "@vw/db";
import { toBillingEvent, verifyAndParse } from "@vw/billing";
import { reportPeriodUsage } from "@/lib/billing-service";

// The raw body is required for signature verification, so this route must
// not run on the edge and must not have its body parsed.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const signature = req.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing signature" }, { status: 400 });

  const raw = await req.text();

  let event;
  try {
    // ALWAYS verify first. An unverified webhook is an unauthenticated
    // request that can grant somebody a subscription.
    event = verifyAndParse(raw, signature);
  } catch (err) {
    return NextResponse.json(
      { error: `Signature verification failed: ${(err as Error).message}` },
      { status: 400 }
    );
  }

  // Idempotency. Stripe retries; a duplicate delivery must not activate a
  // plan twice or fire a second dunning email.
  const seen = await prisma.processedWebhookEvent.findUnique({ where: { id: event.id } });
  if (seen) return NextResponse.json({ received: true, duplicate: true });

  const billing = toBillingEvent(event);

  try {
    switch (billing.type) {
      case "subscription_activated": {
        if (!billing.organisationId || !billing.subscriptionId) break;
        await prisma.subscription.upsert({
          where: { stripeSubscriptionId: billing.subscriptionId },
          create: {
            organisationId: billing.organisationId,
            planKey: billing.planKey,
            stripeCustomerId: billing.customerId,
            stripeSubscriptionId: billing.subscriptionId,
            status: "active",
            currentPeriodStart: new Date(),
            currentPeriodEnd: new Date(Date.now() + 30 * 86_400_000)
          },
          update: { status: "active", planKey: billing.planKey, firstFailedPaymentOn: null, accessLevel: "full" }
        });
        break;
      }

      case "subscription_updated": {
        await prisma.subscription.updateMany({
          where: { stripeSubscriptionId: billing.subscriptionId },
          data: {
            status: billing.status as never,
            currentPeriodEnd: new Date(billing.currentPeriodEnd * 1000),
            ...(billing.planKey ? { planKey: billing.planKey } : {})
          }
        });
        break;
      }

      case "subscription_cancelled": {
        await prisma.subscription.updateMany({
          where: { stripeSubscriptionId: billing.subscriptionId },
          data: { status: "canceled", cancelAtPeriodEnd: true }
        });
        break;
      }

      case "payment_succeeded": {
        // A successful payment clears the dunning state and restores access.
        await prisma.subscription.updateMany({
          where: { stripeCustomerId: billing.customerId },
          data: { firstFailedPaymentOn: null, accessLevel: "full", status: "active" }
        });
        break;
      }

      case "payment_failed": {
        const sub = await prisma.subscription.findFirst({
          where: { stripeCustomerId: billing.customerId }
        });
        if (sub && !sub.firstFailedPaymentOn) {
          // Start the dunning clock on the FIRST failure only, so a retry
          // does not silently reset the customer's grace period.
          await prisma.subscription.update({
            where: { id: sub.id },
            data: { firstFailedPaymentOn: new Date(), status: "past_due" }
          });
        }
        break;
      }

      case "mandate_pending": {
        await prisma.subscription.updateMany({
          where: { stripeCustomerId: billing.customerId },
          data: { paymentMethod: "bacs_debit", bacsMandateStatus: "pending" }
        });
        break;
      }

      case "mandate_failed": {
        await prisma.subscription.updateMany({
          where: { stripeCustomerId: billing.customerId },
          data: { bacsMandateStatus: `failed: ${billing.reason}` }
        });
        break;
      }

      case "invoice_upcoming": {
        if (!billing.subscriptionId) break;
        const sub = await prisma.subscription.findUnique({
          where: { stripeSubscriptionId: billing.subscriptionId }
        });
        if (sub) await reportPeriodUsage(sub.id);
        break;
      }

      case "dispute_opened":
      case "charge_refunded":
      case "ignored":
        break;
    }

    await prisma.processedWebhookEvent.create({
      data: { id: event.id, type: event.type }
    });

    return NextResponse.json({ received: true });
  } catch (err) {
    // Return 500 so Stripe retries. The event is NOT marked processed.
    console.error("Webhook handling failed", { eventId: event.id, type: event.type, err });
    return NextResponse.json({ error: "Handler failed" }, { status: 500 });
  }
}
