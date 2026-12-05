import { NextResponse } from "next/server";
import { z } from "zod";
import { DbAttemptStore, consumeRateLimit, resetIpKey } from "@vw/auth";
import { clientIp } from "@/lib/auth-context";
import { logEvent } from "@/lib/logger";
import { resetPassword } from "@/lib/password-reset";

export const runtime = "nodejs";

const attemptStore = new DbAttemptStore();

export async function POST(request: Request) {
  const parsed = z.object({ token: z.string().min(1).max(200), password: z.string().min(12).max(256) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { title: "Validation failed", status: 422, detail: "Use a reset link and a password of at least 12 characters." },
      { status: 422 }
    );
  }

  const ip = await clientIp();
  try {
    const ipLimit = await consumeRateLimit(attemptStore, resetIpKey(ip), { limit: 10, windowMs: 15 * 60 * 1000 });
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { title: "Too many attempts", status: 429, detail: "Please wait before retrying password reset." },
        { status: 429, headers: { "Retry-After": String(Math.ceil(ipLimit.retryAfterMs / 1000)) } }
      );
    }

    const result = await resetPassword(parsed.data.token, parsed.data.password);
    if (result === "invalid") {
      return NextResponse.json({ title: "Reset link invalid", status: 400, detail: "This reset link is invalid or expired." }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    logEvent("warn", "auth.reset_password.rejected", { error });
    return NextResponse.json(
      { title: "Password rejected", status: 422, detail: error instanceof Error ? error.message : "Choose a different password." },
      { status: 422 }
    );
  }
}
