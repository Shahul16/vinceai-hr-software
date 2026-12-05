import { Resend } from "resend";
import { withBillingWebhookContext } from "@vw/db";
import { logEvent } from "./logger";

export class ResendWebhookNotConfiguredError extends Error {
  constructor() {
    super("RESEND_WEBHOOK_SECRET is not configured");
    this.name = "ResendWebhookNotConfiguredError";
  }
}

export class ResendWebhookSignatureError extends Error {
  constructor(message = "Invalid Resend webhook signature") {
    super(message);
    this.name = "ResendWebhookSignatureError";
  }
}

export interface ResendSvixHeaders {
  id: string;
  timestamp: string;
  signature: string;
}

export interface VerifiedResendEvent {
  type: string;
  created_at?: string;
  data?: {
    email_id?: string;
    to?: string[] | string;
    [key: string]: unknown;
  };
}

export function verifyResendWebhook(
  rawBody: string,
  headers: Partial<ResendSvixHeaders>,
  webhookSecret: string | undefined
): VerifiedResendEvent {
  if (!webhookSecret) throw new ResendWebhookNotConfiguredError();
  if (!headers.id || !headers.timestamp || !headers.signature) {
    throw new ResendWebhookSignatureError("Missing Svix verification headers");
  }

  const client = new Resend(process.env["RESEND_API_KEY"] || "re_verify");
  try {
    return client.webhooks.verify({
      payload: rawBody,
      headers: {
        id: headers.id,
        timestamp: headers.timestamp,
        signature: headers.signature
      },
      webhookSecret
    }) as unknown as VerifiedResendEvent;
  } catch (err) {
    throw new ResendWebhookSignatureError(err instanceof Error ? err.message : undefined);
  }
}

const ALERT_EVENT_TYPES = new Set([
  "email.bounced",
  "email.complained",
  "email.failed",
  "email.suppressed"
]);

export async function processResendWebhookEvent(args: {
  svixId: string;
  event: VerifiedResendEvent;
}): Promise<{ received: true; duplicate?: true; eventType: string }> {
  const existing = await withBillingWebhookContext((tx) =>
    tx.emailEvent.findUnique({ where: { svixId: args.svixId }, select: { id: true } })
  );
  if (existing) {
    return { received: true, duplicate: true, eventType: args.event.type };
  }

  const emailId = String(args.event.data?.email_id ?? "unknown");
  const recipients = args.event.data?.to;
  const recipient = Array.isArray(recipients)
    ? (recipients[0] ?? null)
    : typeof recipients === "string"
      ? recipients
      : null;

  await withBillingWebhookContext((tx) =>
    tx.emailEvent.create({
      data: {
        svixId: args.svixId,
        resendEmailId: emailId,
        eventType: args.event.type,
        recipient,
        payload: {
          emailId,
          type: args.event.type,
          createdAt: args.event.created_at ?? null
        } as never
      }
    })
  );

  if (ALERT_EVENT_TYPES.has(args.event.type)) {
    logEvent("error", "email.delivery.failure_signal", {
      eventType: args.event.type,
      emailId
    });
  } else if (args.event.type === "email.delivery_delayed") {
    logEvent("warn", "email.delivery.delayed", {
      eventType: args.event.type,
      emailId
    });
  } else {
    logEvent("info", "email.delivery.event", {
      eventType: args.event.type,
      emailId
    });
  }

  return { received: true, eventType: args.event.type };
}
