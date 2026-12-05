import { NextResponse } from "next/server";
import { verifyAndParse } from "@vw/billing";
import { logEvent } from "@/lib/logger";
import { processStripeBillingEvent } from "@/lib/stripe-webhook-service";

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
    // Verify the signature FIRST on the raw body.
    event = verifyAndParse(raw, signature);
  } catch (err) {
    logEvent("warn", "billing.webhook.signature_failed", { error: err });
    return NextResponse.json(
      { error: `Signature verification failed: ${(err as Error).message}` },
      { status: 400 }
    );
  }

  try {
    const result = await processStripeBillingEvent(event);
    return NextResponse.json(result);
  } catch (err) {
    // Return 500 so Stripe retries; event is NOT recorded in ProcessedWebhookEvent.
    logEvent("error", "billing.webhook.handler_failed", { eventId: event.id, type: event.type, error: err });
    return NextResponse.json({ error: "Handler failed" }, { status: 500 });
  }
}
