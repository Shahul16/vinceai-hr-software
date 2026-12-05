import { NextResponse } from "next/server";
import { z } from "zod";
import {
  DbAttemptStore, MFA_ENROLMENT_LIFETIME_MS, SESSION_COOKIE, authenticate,
  createSession, sessionCookieOptionsFor
} from "@vw/auth";
import { withAuthContext } from "@vw/db";
import { clientIp } from "@/lib/auth-context";
import { logEvent } from "@/lib/logger";

export const runtime = "nodejs";

const attemptStore = new DbAttemptStore();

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
      if (result.reason === "mfa_required") {
        return NextResponse.json({ title: "Two-factor code required", status: 401, mfaRequired: true }, { status: 401 });
      }
      return NextResponse.json(
        { title: "Sign-in failed", status: 401, detail: "Check your email and password and try again." },
        { status: 401 }
      );
    }

    const membership = await withAuthContext((tx) =>
      tx.membership.findFirst({
        where: { userId: result.userId }, select: { organisationId: true }
      })
    );

    const userAgent = req.headers.get("user-agent");
    const { token, expiresAt } = await createSession({
      userId: result.userId,
      ...(membership ? { organisationId: membership.organisationId } : {}),
      mfaSatisfied: result.mfaSatisfied,
      ...(result.mfaEnrolmentRequired ? { ttlMs: MFA_ENROLMENT_LIFETIME_MS } : {}),
      ipAddress: ip,
      ...(userAgent ? { userAgent } : {})
    });

    await withAuthContext((tx) =>
      tx.user.update({ where: { id: result.userId }, data: { lastLoginAt: new Date() } })
    );

    const res = NextResponse.json({
      ok: true,
      expiresAt,
      ...(result.mfaEnrolmentRequired
        ? { mfaEnrolmentRequired: true, redirectTo: "/mfa/enrol" }
        : {})
    });
    res.cookies.set(SESSION_COOKIE, token, sessionCookieOptionsFor(expiresAt));
    return res;
  } catch (error) {
    logEvent("error", "auth.login.db_failure", { error });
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
