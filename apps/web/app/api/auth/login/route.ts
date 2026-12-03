import { NextResponse } from "next/server";
import { z } from "zod";
import {
  MemoryAttemptStore, SESSION_COOKIE, authenticate, createSession, sessionCookieOptions
} from "@vw/auth";
import { prisma } from "@vw/db";
import { clientIp } from "@/lib/auth-context";

export const runtime = "nodejs";

// Single-instance only. Swap for a Redis-backed store before scaling out,
// or each instance keeps its own counters and the effective limit multiplies.
const attemptStore = new MemoryAttemptStore();

const body = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  totpCode: z.string().optional(),
  recoveryCode: z.string().optional()
});

export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ title: "Validation failed", status: 422 }, { status: 422 });
  }

  const ip = await clientIp();
  try {
    const result = await authenticate({
      email: parsed.data.email,
      password: parsed.data.password,
      ...(parsed.data.totpCode ? { totpCode: parsed.data.totpCode } : {}),
      ...(parsed.data.recoveryCode ? { recoveryCode: parsed.data.recoveryCode } : {}),
      ipAddress: ip,
      store: attemptStore
    });

    if (!result.ok) {
      if (result.reason === "throttled") {
        return NextResponse.json(
          { title: "Too many attempts", status: 429, detail: "Please wait before trying again." },
          { status: 429, headers: { "Retry-After": String(Math.ceil((result.retryAfterMs ?? 0) / 1000)) } }
        );
      }
      // `mfa_required` is safe to distinguish: the caller already proved the
      // password. Everything else collapses to one message, so a failure never
      // reveals whether the account exists.
      if (result.reason === "mfa_required") {
        return NextResponse.json({ title: "Two-factor code required", status: 401, mfaRequired: true }, { status: 401 });
      }
      return NextResponse.json(
        { title: "Sign-in failed", status: 401, detail: "Check your email and password and try again." },
        { status: 401 }
      );
    }

    const membership = await prisma.membership.findFirst({
      where: { userId: result.userId }, select: { organisationId: true }
    });

    // Built conditionally rather than assigning undefined: under
    // exactOptionalPropertyTypes an explicit `undefined` is not the same as an
    // absent key, and the compiler is right to reject it.
    const userAgent = req.headers.get("user-agent");
    const { token, expiresAt } = await createSession({
      userId: result.userId,
      ...(membership ? { organisationId: membership.organisationId } : {}),
      mfaSatisfied: result.mfaSatisfied,
      ipAddress: ip,
      ...(userAgent ? { userAgent } : {})
    });

    await prisma.user.update({ where: { id: result.userId }, data: { lastLoginAt: new Date() } });

    const res = NextResponse.json({ ok: true, expiresAt });
    res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions);
    return res;
  } catch (error) {
    console.error("[auth/login] database operation failed", error);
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
