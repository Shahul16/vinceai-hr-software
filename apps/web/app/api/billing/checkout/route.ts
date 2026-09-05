import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@vw/db";
import { createCheckoutSession, getPlan, planList } from "@vw/billing";
import { env } from "@/lib/env";
import { authProblem, currentContext } from "@/lib/auth-context";

export const runtime = "nodejs";

const body = z.object({
  planKey: z.enum(planList().map((p) => p.key) as [string, ...string[]]),
  organisationId: z.string().min(1)
});

export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { type: "about:blank", title: "Validation failed", status: 422, errors: parsed.error.issues },
      { status: 422 }
    );
  }

  // Billing changes money, so this route requires a satisfied second factor —
  // currentContext() enforces that for every privileged role.
  const auth = await currentContext(parsed.data.organisationId);
  if (!auth.ok) return authProblem(auth.failure);
  const ctx = auth.ctx;
  const org = await prisma.organisation.findFirst({ where: { id: ctx.organisationId } });
  // Out of scope returns 404, never 403 — 403 would confirm the org exists.
  if (!org) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const existing = await prisma.subscription.findFirst({
    where: { organisationId: org.id, status: { in: ["active", "trialing"] } }
  });

  const user = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userId } });
  const plan = getPlan(parsed.data.planKey as never);

  const session = await createCheckoutSession({
    organisationId: org.id,
    planKey: plan.key,
    customerEmail: user.email,
    stripeCustomerId: existing?.stripeCustomerId ?? null,
    // Bacs Direct Debit is UK-only.
    allowBacs: org.countryCode.toUpperCase() === "GB",
    successUrl: `${env.APP_URL}/settings/billing?checkout=success`,
    cancelUrl: `${env.APP_URL}/settings/billing?checkout=cancelled`,
    trialDays: 14
  });

  return NextResponse.json({ url: session.url });
}
