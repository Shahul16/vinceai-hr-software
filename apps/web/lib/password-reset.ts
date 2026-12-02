import { createHash, randomBytes } from "node:crypto";
import { Resend } from "resend";
import { prisma } from "@vw/db";
import { hashPassword, validatePassword } from "@vw/auth";
import { env } from "./env";

const TOKEN_TTL_MS = 60 * 60 * 1000;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function issuePasswordReset(email: string): Promise<void> {
  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) {
    throw new Error("Password recovery is unavailable until email delivery is configured.");
  }
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() }, select: { id: true, email: true, name: true } });
  if (!user) return;

  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);
  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } }),
    prisma.passwordResetToken.create({
      data: { userId: user.id, tokenHash, expiresAt: new Date(Date.now() + TOKEN_TTL_MS) }
    })
  ]);

  const resetUrl = `${env.APP_URL}/reset-password?token=${encodeURIComponent(token)}`;
  const resend = new Resend(env.RESEND_API_KEY);
  const idempotencyKey = `password-reset/${tokenHash}`;

  let lastError: string | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const result = await resend.emails.send(
      {
        from: env.RESEND_FROM_EMAIL,
        to: user.email,
        subject: "Reset your VinceAI Workforce password",
        text: [
          `Hello ${user.name ?? "there"},`,
          "",
          "Use the link below to set a new password. It expires in one hour and can only be used once:",
          resetUrl,
          "",
          "If you did not request this, you can ignore this email."
        ].join("\n")
      },
      { idempotencyKey }
    );
    if (!result.error) {
      console.info("Password reset email dispatched", { emailId: result.data?.id ?? null });
      return;
    }
    lastError = result.error.message;
    const statusCode = "statusCode" in result.error ? Number(result.error.statusCode) : 0;
    const retryable = statusCode === 429 || statusCode >= 500 || statusCode === 0;
    if (!retryable || attempt === 2) break;
    await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
  }

  throw new Error(`Password reset email failed: ${lastError ?? "Unknown error"}`);
}

export async function resetPassword(token: string, password: string): Promise<"updated" | "invalid"> {
  const passwordProblem = await validatePassword(password);
  if (passwordProblem) throw new Error(passwordProblem.message);

  const row = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!row || row.usedAt || row.expiresAt <= new Date()) return "invalid";

  const passwordHash = await hashPassword(password);
  await prisma.$transaction([
    prisma.user.update({ where: { id: row.userId }, data: { passwordHash } }),
    prisma.passwordResetToken.update({ where: { id: row.id }, data: { usedAt: new Date() } }),
    prisma.session.updateMany({ where: { userId: row.userId, revokedAt: null }, data: { revokedAt: new Date() } })
  ]);
  return "updated";
}
