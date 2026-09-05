import { createHash } from "node:crypto";

/**
 * Password policy, following NCSC and OWASP guidance rather than folklore.
 *
 * We require LENGTH and check against known breaches. We do NOT require
 * mixed case, digits and symbols, and we do NOT force rotation — both push
 * people towards `Password1!` and sticky notes, which is worse than a long
 * passphrase they can remember.
 */
export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 256;   // bound the argon2 input

export type PasswordProblem =
  | { code: "too_short"; message: string }
  | { code: "too_long"; message: string }
  | { code: "breached"; message: string };

export function checkPasswordShape(password: string): PasswordProblem | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return {
      code: "too_short",
      message: `Use at least ${MIN_PASSWORD_LENGTH} characters. A memorable phrase of three or four words is stronger than a short password with symbols in it.`
    };
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return { code: "too_long", message: `Passwords must be at most ${MAX_PASSWORD_LENGTH} characters.` };
  }
  return null;
}

/**
 * Check the password against Have I Been Pwned using k-anonymity: only the
 * first five characters of the SHA-1 hash leave this process, so the password
 * itself is never sent anywhere.
 *
 * Fails OPEN. If HIBP is unreachable we allow the password rather than
 * locking a customer out of their compliance records because a third-party
 * API is down — the shape rules above still apply.
 */
export async function isBreachedPassword(
  password: string,
  fetchImpl: typeof fetch = fetch
): Promise<boolean> {
  try {
    const sha1 = createHash("sha1").update(password).digest("hex").toUpperCase();
    const prefix = sha1.slice(0, 5);
    const suffix = sha1.slice(5);

    const res = await fetchImpl(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { "Add-Padding": "true" },
      signal: AbortSignal.timeout(3000)
    });
    if (!res.ok) return false;

    const body = await res.text();
    for (const line of body.split("\n")) {
      const [hashSuffix, count] = line.trim().split(":");
      if (hashSuffix === suffix && Number(count ?? 0) > 0) return true;
    }
    return false;
  } catch {
    return false;   // fail open, deliberately
  }
}

export async function validatePassword(
  password: string,
  fetchImpl?: typeof fetch
): Promise<PasswordProblem | null> {
  const shape = checkPasswordShape(password);
  if (shape) return shape;

  if (await isBreachedPassword(password, fetchImpl)) {
    return {
      code: "breached",
      message: "This password has appeared in a known data breach. Please choose a different one."
    };
  }
  return null;
}
