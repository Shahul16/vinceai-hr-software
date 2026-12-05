import { NextResponse } from "next/server";
import { z } from "zod";
import { DbAttemptStore, consumeRateLimit, forgotEmailKey, forgotIpKey } from "@vw/auth";
import { clientIp } from "@/lib/auth-context";
import { logEvent } from "@/lib/logger";
import { issuePasswordReset } from "@/lib/password-reset";

export const runtime = "nodejs";

const attemptStore = new DbAttemptStore();

export async function POST(request: Request) {
  const parsed = z.object({ email: z.string().trim().email().max(320) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ title: "Validation failed", status: 422 }, { status: 422 });

  const ip = await clientIp();
  try {
    const ipLimit = await consumeRateLimit(attemptStore, forgotIpKey(ip), { limit: 6, windowMs: 15 * 60 * 1000 });
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { title: "Too many attempts", status: 429, detail: "Please wait before requesting another password reset." },
        { status: 429, headers: { "Retry-After": String(Math.ceil(ipLimit.retryAfterMs / 1000)) } }
      );
    }

    const emailLimit = await consumeRateLimit(attemptStore, forgotEmailKey(parsed.data.email), { limit: 3, windowMs: 15 * 60 * 1000 });
    if (!emailLimit.allowed) {
      // Never disclose whether the email exists or hit a per-account limit.
      return NextResponse.json({ ok: true });
    }

    await issuePasswordReset(parsed.data.email);
  } catch (error) {
    if (error instanceof Error && error.message.includes("Password recovery is unavailable")) {
      return NextResponse.json({ title: "Password recovery unavailable", status: 503, detail: "Email delivery is not configured yet." }, { status: 503 });
    }
    logEvent("error", "auth.forgot_password.error", { error });
    return NextResponse.json(
      { title: "Service unavailable", status: 503, detail: "Password recovery is temporarily unavailable." },
      { status: 503 }
    );
  }
  return NextResponse.json({ ok: true });
}
