import { authenticator } from "otplib";
import { randomBytes, createHash, timingSafeEqual } from "node:crypto";

/**
 * TOTP multi-factor authentication.
 *
 * Mandatory for any role that can approve, discharge an obligation, or change
 * billing. The reason is specific to this product: a compromised account here
 * does not just leak data, it can mark a Home Office reporting duty as
 * discharged when it was never reported — hiding a live compliance failure
 * from the customer until an audit finds it.
 */

// One step of tolerance either side (±30s) for clock drift. Wider windows
// meaningfully extend the replay opportunity for a phished code.
authenticator.options = { window: 1, step: 30 };

export function generateMfaSecret(): string {
  return authenticator.generateSecret();
}

export function mfaProvisioningUri(secret: string, accountEmail: string): string {
  return authenticator.keyuri(accountEmail, "Vince Workforce", secret);
}

export function verifyTotp(secret: string, token: string): boolean {
  const cleaned = token.replace(/\s/g, "");
  if (!/^\d{6}$/.test(cleaned)) return false;
  try {
    return authenticator.verify({ token: cleaned, secret });
  } catch {
    return false;
  }
}

/**
 * Recovery codes, for a lost authenticator device.
 *
 * Stored as SHA-256 hashes: they are high-entropy random values, so a fast
 * hash is appropriate (unlike a password, which needs argon2). Shown to the
 * user exactly once.
 */
export function generateRecoveryCodes(count = 10): string[] {
  return Array.from({ length: count }, () => {
    const raw = randomBytes(5).toString("hex").toUpperCase();
    return `${raw.slice(0, 5)}-${raw.slice(5, 10)}`;
  });
}

export const hashRecoveryCode = (code: string): string =>
  createHash("sha256").update(code.replace(/[\s-]/g, "").toUpperCase()).digest("hex");

/** Constant-time comparison, so timing cannot reveal how much of a code matched. */
export function verifyRecoveryCode(candidate: string, storedHashes: string[]): string | null {
  const candidateHash = hashRecoveryCode(candidate);
  const candidateBuf = Buffer.from(candidateHash, "hex");
  for (const stored of storedHashes) {
    const storedBuf = Buffer.from(stored, "hex");
    if (storedBuf.length === candidateBuf.length && timingSafeEqual(storedBuf, candidateBuf)) {
      return stored;
    }
  }
  return null;
}

/** Roles that cannot act without a second factor. */
const MFA_REQUIRED_ROLES = new Set(["owner", "admin", "approver", "payroll_operator"]);
export const roleRequiresMfa = (role: string): boolean => MFA_REQUIRED_ROLES.has(role);
