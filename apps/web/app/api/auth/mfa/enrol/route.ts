import { NextResponse } from "next/server";
import { z } from "zod";
import {
  generateMfaSecret, generateRecoveryCodes, hashRecoveryCode,
  mfaProvisioningUri, revokeAllSessionsForUser, verifyTotp, encryptMfaSecret, decryptMfaSecret
} from "@vw/auth";
import { prisma, recordAudit } from "@vw/db";
import { authProblem, currentContext } from "@/lib/auth-context";

export const runtime = "nodejs";

/** Step 1: issue a secret and a provisioning URI for the authenticator app. */
export async function GET() {
  const auth = await currentContext();
  // A user mid-enrolment has not satisfied MFA yet, so `mfa_required` is the
  // expected state here and must not block enrolment itself.
  if (!auth.ok && auth.failure.kind !== "mfa_required") return authProblem(auth.failure);

  const secret = generateMfaSecret();
  const userId = auth.ok ? auth.ctx.userId : null;
  if (!userId) return authProblem({ kind: "unauthenticated" });

  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true } });
  // Held unconfirmed until a valid code proves the app is set up correctly.
  await prisma.user.update({ where: { id: userId }, data: { mfaSecret: encryptMfaSecret(secret), mfaEnabled: false } });

  return NextResponse.json({ secret, provisioningUri: mfaProvisioningUri(secret, user.email) });
}

/** Step 2: confirm with a live code, then issue single-use recovery codes. */
export async function POST(req: Request) {
  const auth = await currentContext();
  if (!auth.ok && auth.failure.kind !== "mfa_required") return authProblem(auth.failure);
  if (!auth.ok) return authProblem({ kind: "unauthenticated" });

  const parsed = z.object({ totpCode: z.string() }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ title: "Validation failed", status: 422 }, { status: 422 });

  const user = await prisma.user.findUniqueOrThrow({
    where: { id: auth.ctx.userId }, select: { mfaSecret: true }
  });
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
  await prisma.$transaction([
    prisma.user.update({
      where: { id: auth.ctx.userId },
      data: { mfaEnabled: true, mfaEnrolledAt: new Date() }
    }),
    prisma.recoveryCode.deleteMany({ where: { userId: auth.ctx.userId, usedAt: null } }),
    prisma.recoveryCode.createMany({
      data: codes.map((c) => ({ userId: auth.ctx.userId, codeHash: hashRecoveryCode(c) }))
    })
  ]);

  // Enabling a second factor invalidates every existing session, so a
  // session created before enrolment cannot keep the weaker guarantee.
  await revokeAllSessionsForUser(auth.ctx.userId);

  await recordAudit({
    ctx: auth.ctx, action: "auth.mfa.enrolled",
    entityType: "User", entityId: auth.ctx.userId
  });

  // Shown once. We store only hashes, so they cannot be re-displayed.
  return NextResponse.json({
    ok: true,
    recoveryCodes: codes,
    notice: "Save these now. Each can be used once, and they will not be shown again."
  });
}
