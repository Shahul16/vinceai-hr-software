import { NextResponse } from "next/server";
import { prisma } from "@vw/db";
import { createPortalSession } from "@vw/billing";
import { env } from "@/lib/env";
import { getTenantContext } from "@/lib/session";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const userId = req.headers.get("x-demo-user-id");
  if (!userId) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

  const ctx = await getTenantContext(userId);
  const sub = await prisma.subscription.findFirst({ where: { organisationId: ctx.organisationId } });
  if (!sub) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const session = await createPortalSession(sub.stripeCustomerId, `${env.APP_URL}/settings/billing`);
  return NextResponse.json({ url: session.url });
}
