import { NextResponse } from "next/server";
import { z } from "zod";
import {
  SESSION_COOKIE, decryptMfaSecret, encryptMfaSecret, generateMfaSecret,
  generateRecoveryCodes, hashRecoveryCode, mfaProvisioningUri,
  revokeAllSessionsForUser, sessionCookieOptions, verifyTotp
} from "@vw/auth";
import { recordAudit, withAuthContext, withTenantContext } from "@vw/db";
import { authProblem, mfaEnrolmentContext } from "@/lib/auth-context";

export const runtime = "nodejs";

/** Step 1: issue a secret and provisioning URI for the authenticator app. */
export async function GET() {
  const auth = await mfaEnrolmentContext();
  if (!auth.ok) return authProblem(auth.failure);

  const secret = generateMfaSecret();
  await withAuthContext((tx) =>
    tx.user.update({
      where: { id: auth.userId },
      data: { mfaSecret: encryptMfaSecret(secret), mfaEnabled: false }
    })
  );

  return NextResponse.json({
    secret,
    provisioningUri: mfaProvisioningUri(secret, auth.email)
  });
}

/** Step 2: confirm with a live code, issue single-use recovery codes, and revoke prior sessions. */
export async function POST(req: Request) {
  const auth = await mfaEnrolmentContext();
  if (!auth.ok) return authProblem(auth.failure);

  const parsed = z.object({ totpCode: z.string().min(6).max(12) }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ title: "Validation failed", status: 422, detail: "Enter the 6-digit code from your authenticator app." }, { status: 422 });
  }

  const user = await withAuthContext((tx) =>
    tx.user.findUniqueOrThrow({ where: { id: auth.userId }, select: { mfaSecret: true } })
  );

  let valid = false;
  try {
    valid = Boolean(user.mfaSecret && verifyTotp(decryptMfaSecret(user.mfaSecret), parsed.data.totpCode));
  } catch {
    valid = false;
  }
  if (!valid) {
    return NextResponse.json(
      { title: "That code did not match", status: 400, detail: "Check your authenticator app and try the current code." },
      { status: 400 }
    );
  }

  const codes = generateRecoveryCodes();
  await withAuthContext(async (tx) => {
    await tx.user.update({
      where: { id: auth.userId },
      data: { mfaEnabled: true, mfaEnrolledAt: new Date() }
    });
    await tx.recoveryCode.deleteMany({ where: { userId: auth.userId, usedAt: null } });
    await tx.recoveryCode.createMany({
      data: codes.map((c) => ({ userId: auth.userId, codeHash: hashRecoveryCode(c) }))
    });
  });

  // Enabling a second factor invalidates every pre-enrolment session so the
  // user signs in cleanly with their new authenticator factor.
  await revokeAllSessionsForUser(auth.userId);

  await withTenantContext(auth.ctx, async (tx) => {
    await recordAudit({
      ctx: auth.ctx,
      tx,
      action: "auth.mfa.enrolled",
      entityType: "User",
      entityId: auth.userId
    });
  });

  const res = NextResponse.json({
    ok: true,
    recoveryCodes: codes,
    redirectTo: "/login?mfa=1&enrolled=1",
    notice: "Save these recovery codes now. Each can be used once, and they will not be shown again."
  });
  res.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions, maxAge: 0 });
  return res;
}
