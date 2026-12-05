import { NextResponse } from "next/server";
import { z } from "zod";
import { tenantClient } from "@vw/db";
import {
  APPROVED_LAUNCH_PLAN_KEYS,
  InvalidPromotionCodeError,
  MissingPriceConfigurationError,
  UnapprovedPlanError,
  createCheckoutSession,
  getPlan
} from "@vw/billing";
import { env, isCommercialOnboardingEnabled, sellerIsVatRegistered } from "@/lib/env";
import { assertCanManageBilling, authProblem, currentContext } from "@/lib/auth-context";
import { logEvent } from "@/lib/logger";

export const runtime = "nodejs";

const body = z.object({
  planKey: z.enum(APPROVED_LAUNCH_PLAN_KEYS as unknown as [string, ...string[]]),
  organisationId: z.string().min(1).optional(),
  promotionCode: z.string().trim().max(64).optional()
});

export async function POST(req: Request) {
  if (!isCommercialOnboardingEnabled()) {
    return NextResponse.json(
      {
        title: "Commercial billing paused",
        status: 503,
        detail: "Workspace billing and live checkouts are paused during pre-launch verification."
      },
      { status: 503 }
    );
  }
  if (!env.STRIPE_SECRET_KEY || !env.STRIPE_PUBLISHABLE_KEY) {
    return NextResponse.json(
      { title: "Billing unavailable", status: 503, detail: "Billing is not configured yet." },
      { status: 503 }
    );
  }
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      {
        type: "about:blank",
        title: "Validation failed",
        status: 422,
        detail: "Select an available UK Sponsor plan to continue.",
        errors: parsed.error.issues
      },
      { status: 422 }
    );
  }

  const auth = await currentContext();
  if (!auth.ok) return authProblem(auth.failure);
  const ctx = auth.ctx;
  const denied = assertCanManageBilling(ctx);
  if (denied) return denied;
  if (parsed.data.organisationId && parsed.data.organisationId !== ctx.organisationId) {
    return NextResponse.json({ title: "Not found", status: 404 }, { status: 404 });
  }

  const db = tenantClient(ctx);
  const org = await db.organisation.findFirst({ where: { id: ctx.organisationId } });
  if (!org) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const existing = await db.subscription.findFirst({
    where: { organisationId: org.id, status: { in: ["active", "trialing"] } }
  });

  const user = await db.user.findUniqueOrThrow({ where: { id: ctx.userId }, select: { email: true } });
  const plan = getPlan(parsed.data.planKey as never);

  try {
    const session = await createCheckoutSession({
      organisationId: org.id,
      planKey: plan.key,
      customerEmail: user.email,
      stripeCustomerId: existing?.stripeCustomerId ?? null,
      allowBacs: org.countryCode.toUpperCase() === "GB",
      enableAutomaticTax: sellerIsVatRegistered(),
      ...(parsed.data.promotionCode ? { promotionCode: parsed.data.promotionCode } : {}),
      successUrl: `${env.APP_URL}/settings/billing?checkout=success`,
      cancelUrl: `${env.APP_URL}/settings/billing?checkout=cancelled`,
      trialDays: 14
    });
    return NextResponse.json({ url: session.url });
  } catch (err) {
    if (err instanceof InvalidPromotionCodeError || err instanceof UnapprovedPlanError) {
      return NextResponse.json(
        { type: "about:blank", title: "Invalid checkout request", status: 422, detail: err.message },
        { status: 422 }
      );
    }
    if (err instanceof MissingPriceConfigurationError) {
      logEvent("error", "billing.checkout.missing_prices", { planKey: plan.key, error: err });
      return NextResponse.json(
        { title: "Billing unavailable", status: 503, detail: "Plan pricing is not configured yet." },
        { status: 503 }
      );
    }
    logEvent("error", "billing.checkout.error", { planKey: plan.key, error: err });
    return NextResponse.json(
      { title: "Checkout failed", status: 502, detail: "Could not start checkout session." },
      { status: 502 }
    );
  }
}
