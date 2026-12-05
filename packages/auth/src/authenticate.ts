import { withAuthContext } from "@vw/db";
import { hashPassword, needsRehash, verifyPassword } from "./password";
import { decryptMfaSecret } from "./mfa-secrets";
import { roleRequiresMfa, verifyRecoveryCode, verifyTotp } from "./mfa";
import {
  accountKey, checkThrottle, clearFailures, ipKey, recordFailure,
  type AttemptStore
} from "./rate-limit";

export type AuthResult =
  | { ok: true; userId: string; mfaSatisfied: boolean; mfaEnrolmentRequired: boolean }
  | { ok: false; reason: "invalid_credentials" | "mfa_required" | "mfa_invalid" | "throttled"; retryAfterMs?: number };

/**
 * A dummy argon2 hash, verified against when the account does not exist.
 *
 * Without this, a request for an unknown email returns in ~1ms while a known
 * email takes ~50ms of hashing — a timing oracle that lets anyone enumerate
 * which of their targets are customers. Enumerating a sponsor licence
 * holder's staff is exactly the reconnaissance we should not make easy.
 */
const DUMMY_HASH =
  "$argon2id$v=19$m=19456,t=2,p=1$c29tZXNhbHR2YWx1ZQ$3Vd0hLm6RQ0Mkd0j0uW1YQXk8pQ6Fb1yJ8lQ2sK3mNo";

export async function authenticate(args: {
  email: string;
  password: string;
  totpCode?: string;
  recoveryCode?: string;
  ipAddress: string;
  store: AttemptStore;
}): Promise<AuthResult> {
  const emailKey = accountKey(args.email);
  const addressKey = ipKey(args.ipAddress);

  for (const key of [emailKey, addressKey]) {
    const decision = await checkThrottle(args.store, key);
    if (!decision.allowed) {
      return { ok: false, reason: "throttled", retryAfterMs: decision.retryAfterMs };
    }
  }

  const user = await withAuthContext((tx) =>
    tx.user.findUnique({
      where: { email: args.email.toLowerCase() },
      select: {
        id: true, email: true, passwordHash: true, mfaEnabled: true, mfaSecret: true,
        memberships: { select: { role: true } }
      }
    })
  );

  // Always do the hash work, even for an unknown account (see DUMMY_HASH).
  const passwordOk = await verifyPassword(user?.passwordHash ?? DUMMY_HASH, args.password);

  if (!user || !user.passwordHash || !passwordOk) {
    await recordFailure(args.store, emailKey);
    const ipDecision = await recordFailure(args.store, addressKey);
    // One message for every failure mode. Never reveal whether the email
    // exists, or that the password was right but the second factor was wrong.
    return ipDecision.allowed
      ? { ok: false, reason: "invalid_credentials" }
      : { ok: false, reason: "throttled", retryAfterMs: ipDecision.retryAfterMs };
  }

  const roleNeedsMfa = user.memberships.some((m: { role: string }) => roleRequiresMfa(m.role));
  const needsMfa = user.mfaEnabled || roleNeedsMfa;

  if (needsMfa) {
    // Owner / privileged user has proved their password but has not yet
    // completed initial MFA enrolment: issue a short-lived MFA-pending session
    // restricted strictly to /mfa/enrol & /api/auth/mfa/enrol.
    if (!user.mfaEnabled || !user.mfaSecret) {
      await clearFailures(args.store, emailKey);
      await clearFailures(args.store, addressKey);
      return {
        ok: true,
        userId: user.id,
        mfaSatisfied: false,
        mfaEnrolmentRequired: true
      };
    }

    let satisfied = false;

    if (args.totpCode) {
      try {
        satisfied = verifyTotp(decryptMfaSecret(user.mfaSecret), args.totpCode);
      } catch {
        satisfied = false;
      }
    } else if (args.recoveryCode) {
      const codes = await withAuthContext((tx) =>
        tx.recoveryCode.findMany({
          where: { userId: user.id, usedAt: null }, select: { id: true, codeHash: true }
        })
      );
      const matchedHash = verifyRecoveryCode(
        args.recoveryCode,
        codes.map((c: { codeHash: string }) => c.codeHash)
      );
      if (matchedHash) {
        const used = codes.find((c: { id: string; codeHash: string }) => c.codeHash === matchedHash);
        // Burn the code immediately — a recovery code is single-use, and a
        // reusable one is just a second password.
        if (used) {
          await withAuthContext((tx) =>
            tx.recoveryCode.update({ where: { id: used.id }, data: { usedAt: new Date() } })
          );
          satisfied = true;
        }
      }
    } else {
      return { ok: false, reason: "mfa_required" };
    }

    if (!satisfied) {
      await recordFailure(args.store, emailKey);
      return { ok: false, reason: "mfa_invalid" };
    }
  }

  await clearFailures(args.store, emailKey);
  await clearFailures(args.store, addressKey);

  // Opportunistic upgrade if the stored hash predates our current parameters.
  if (needsRehash(user.passwordHash)) {
    const upgraded = await hashPassword(args.password);
    await withAuthContext((tx) =>
      tx.user.update({ where: { id: user.id }, data: { passwordHash: upgraded } })
    );
  }

  return { ok: true, userId: user.id, mfaSatisfied: needsMfa, mfaEnrolmentRequired: false };
}
