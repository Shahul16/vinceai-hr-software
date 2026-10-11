import { NextResponse } from "next/server";
import { prisma } from "@vw/db";
import { createPortalSession } from "@vw/billing";
import { env } from "@/lib/env";
import { assertCanManageBilling, authProblem, currentContext } from "@/lib/auth-context";

export const runtime = "nodejs";

export async function POST() {
  const auth = await currentContext();
  if (!auth.ok) return authProblem(auth.failure);
  const denied = assertCanManageBilling(auth.ctx);
  if (denied) return denied;
  const ctx = auth.ctx;
  const sub = await prisma.subscription.findFirst({ where: { organisationId: ctx.organisationId } });
  if (!sub) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const session = await createPortalSession(sub.stripeCustomerId, `${env.APP_URL}/settings/billing`);
  return NextResponse.json({ url: session.url });
}
