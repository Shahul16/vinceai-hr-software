import { NextResponse } from "next/server";
import { z } from "zod";
import { DbAttemptStore, consumeRateLimit, hashPassword, signupEmailKey, signupIpKey, validatePassword } from "@vw/auth";
import { withAuthContext, type Prisma } from "@vw/db";
import { clientIp } from "@/lib/auth-context";
import { isCommercialOnboardingEnabled } from "@/lib/env";
import { logEvent } from "@/lib/logger";

export const runtime = "nodejs";

const attemptStore = new DbAttemptStore();

const body = z.object({
  name: z.string().trim().min(2).max(120),
  organisation: z.string().trim().min(2).max(140),
  email: z.string().trim().toLowerCase().email().max(320),
  password: z.string().min(12).max(256)
});

export async function POST(request: Request) {
  if (!isCommercialOnboardingEnabled()) {
    return NextResponse.json(
      {
        title: "Commercial onboarding paused",
        status: 503,
        detail:
          "New commercial workspace registration and real employee data processing are paused during pre-launch verification."
      },
      { status: 503 }
    );
  }

  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { title: "Validation failed", status: 422, detail: "Enter a name, organisation, valid email and a password of at least 12 characters." },
      { status: 422 }
    );
  }

  const ip = await clientIp();

  try {
    const [ipLimit, emailLimit] = await Promise.all([
      consumeRateLimit(attemptStore, signupIpKey(ip), { limit: 6, windowMs: 15 * 60 * 1000 }),
      consumeRateLimit(attemptStore, signupEmailKey(parsed.data.email), { limit: 3, windowMs: 15 * 60 * 1000 })
    ]);

    if (!ipLimit.allowed || !emailLimit.allowed) {
      const retryAfter = Math.max(ipLimit.retryAfterMs, emailLimit.retryAfterMs);
      return NextResponse.json(
        { title: "Too many attempts", status: 429, detail: "Please wait before creating another workspace." },
        { status: 429, headers: { "Retry-After": String(Math.ceil(retryAfter / 1000)) } }
      );
    }

    const passwordProblem = await validatePassword(parsed.data.password);
    if (passwordProblem) {
      return NextResponse.json({ title: "Password rejected", status: 422, detail: passwordProblem.message }, { status: 422 });
    }

    const existing = await withAuthContext((tx) =>
      tx.user.findUnique({ where: { email: parsed.data.email }, select: { id: true } })
    );
    if (existing) {
      return NextResponse.json(
        {
          title: "Registration could not be completed",
          status: 409,
          detail: "Could not register this email address. If you already have a workspace, sign in or use password recovery."
        },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    await withAuthContext(async (tx: Prisma.TransactionClient) => {
      const organisation = await tx.organisation.create({ data: { name: parsed.data.organisation } });
      const employer = await tx.employer.create({ data: { organisationId: organisation.id, legalName: parsed.data.organisation } });
      const user = await tx.user.create({ data: { name: parsed.data.name, email: parsed.data.email, passwordHash } });
      await tx.membership.create({ data: { userId: user.id, organisationId: organisation.id, employerId: employer.id, role: "owner" } });
    });

    logEvent("info", "auth.register.created", { ip });
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    logEvent("error", "auth.register.db_failure", { error });
    return NextResponse.json(
      {
        title: "Database unavailable",
        status: 503,
        detail: "The workspace database could not authenticate or be reached. Verify DATABASE_URL credentials and try again."
      },
      { status: 503 }
    );
  }
}
