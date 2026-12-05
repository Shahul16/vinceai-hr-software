import { NextResponse } from "next/server";
import { logEvent } from "@/lib/logger";
import {
  processResendWebhookEvent,
  ResendWebhookNotConfiguredError,
  ResendWebhookSignatureError,
  verifyResendWebhook
} from "@/lib/resend-webhook-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const raw = await req.text();
  const svixId = req.headers.get("svix-id") ?? undefined;
  const svixTimestamp = req.headers.get("svix-timestamp") ?? undefined;
  const svixSignature = req.headers.get("svix-signature") ?? undefined;

  let event;
  try {
    event = verifyResendWebhook(
      raw,
      {
        ...(svixId ? { id: svixId } : {}),
        ...(svixTimestamp ? { timestamp: svixTimestamp } : {}),
        ...(svixSignature ? { signature: svixSignature } : {})
      },
      process.env["RESEND_WEBHOOK_SECRET"]
    );
  } catch (err) {
    if (err instanceof ResendWebhookNotConfiguredError) {
      return NextResponse.json({ title: "Webhook unavailable", status: 503, detail: err.message }, { status: 503 });
    }
    if (err instanceof ResendWebhookSignatureError) {
      logEvent("warn", "email.webhook.signature_failed", { error: err });
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    throw err;
  }

  try {
    const result = await processResendWebhookEvent({ svixId: svixId!, event });
    return NextResponse.json(result);
  } catch (err) {
    logEvent("error", "email.webhook.handler_failed", { svixId, error: err });
    return NextResponse.json({ error: "Handler failed" }, { status: 500 });
  }
}
