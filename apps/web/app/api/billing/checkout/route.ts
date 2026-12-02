import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@vw/db";
import { createCheckoutSession, getPlan, InvalidPromotionCodeError, planList } from "@vw/billing";
import { env, sellerIsVatRegistered } from "@/lib/env";
import { assertCanManageBilling, authProblem, currentContext } from "@/lib/auth-context";

export const runtime = "nodejs";

const body = z.object({
  planKey: z.enum(planList().map((p) => p.key) as [string, ...string[]]),
  organisationId: z.string().min(1).optional(),
  promotionCode: z.string().trim().max(64).optional()
});

export async function POST(req: Request) {
  if (!env.STRIPE_SECRET_KEY || !env.STRIPE_PUBLISHABLE_KEY) {
    return NextResponse.json(
      { title: "Billing unavailable", status: 503, detail: "Billing is not configured yet." },
      { status: 503 }
    );
  }
  const parsed = body.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { type: "about:blank", title: "Validation failed", status: 422, errors: parsed.error.issues },
      { status: 422 }
    );
  }

  // Billing changes money, so this route requires a satisfied second factor —
  // currentContext() enforces that for every privileged role.
  const auth = await currentContext();
  if (!auth.ok) return authProblem(auth.failure);
  const ctx = auth.ctx;
  const denied = assertCanManageBilling(ctx);
  if (denied) return denied;
  if (parsed.data.organisationId && parsed.data.organisationId !== ctx.organisationId) {
    return NextResponse.json({ title: "Not found", status: 404 }, { status: 404 });
  }
  const org = await prisma.organisation.findFirst({ where: { id: ctx.organisationId } });
  // Out of scope returns 404, never 403 — 403 would confirm the org exists.
  if (!org) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const existing = await prisma.subscription.findFirst({
    where: { organisationId: org.id, status: { in: ["active", "trialing"] } }
  });

  const user = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userId } });
  const plan = getPlan(parsed.data.planKey as never);

  let session;
  try {
    session = await createCheckoutSession({
      organisationId: org.id,
      planKey: plan.key,
      customerEmail: user.email,
      stripeCustomerId: existing?.stripeCustomerId ?? null,
      // Bacs Direct Debit is UK-only; Stripe Tax applies only once VAT-registered.
      allowBacs: org.countryCode.toUpperCase() === "GB",
      enableAutomaticTax: sellerIsVatRegistered(),
      ...(parsed.data.promotionCode ? { promotionCode: parsed.data.promotionCode } : {}),
      successUrl: `${env.APP_URL}/settings/billing?checkout=success`,
      cancelUrl: `${env.APP_URL}/settings/billing?checkout=cancelled`,
      trialDays: 14
    });
  } catch (err) {
    if (err instanceof InvalidPromotionCodeError) {
      return NextResponse.json(
        { type: "about:blank", title: "Invalid promotion code", status: 422, detail: err.message },
        { status: 422 }
      );
    }
    throw err;
  }

  return NextResponse.json({ url: session.url });
}
