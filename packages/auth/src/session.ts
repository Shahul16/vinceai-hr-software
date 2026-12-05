import { randomBytes, createHash } from "node:crypto";
import { withAuthContext } from "@vw/db";

/**
 * Server-side sessions.
 *
 * A stateless JWT cannot be revoked before it expires. In a compliance
 * product that matters: when an admin is removed from an organisation, or a
 * laptop is lost, access to immigration records must stop NOW — not in
 * twelve hours. So sessions live in the database and every request checks
 * them.
 *
 * The cookie carries a random token; only its SHA-256 is stored, so a
 * database leak does not hand the attacker live sessions.
 */

export const SESSION_COOKIE = "vw_session";
export const ABSOLUTE_LIFETIME_MS = 12 * 60 * 60 * 1000;      // 12 hours
export const MFA_ENROLMENT_LIFETIME_MS = 15 * 60 * 1000;      // 15 minutes
const IDLE_TIMEOUT_MS = 30 * 60 * 1000;                        // 30 minutes

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(args: {
  userId: string;
  organisationId?: string;
  mfaSatisfied: boolean;
  ttlMs?: number;
  ipAddress?: string;
  userAgent?: string;
}): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString("base64url");
  const lifetime = args.ttlMs ?? ABSOLUTE_LIFETIME_MS;
  const expiresAt = new Date(Date.now() + lifetime);

  await withAuthContext(async (tx) => {
    await tx.session.create({
      data: {
        userId: args.userId,
        tokenHash: hashToken(token),
        organisationId: args.organisationId ?? null,
        mfaSatisfied: args.mfaSatisfied,
        ipAddress: args.ipAddress ?? null,
        userAgent: args.userAgent ?? null,
        expiresAt
      }
    });
  });

  return { token, expiresAt };
}

export interface ResolvedSession {
  sessionId: string;
  userId: string;
  organisationId: string | null;
  mfaSatisfied: boolean;
}

/** Resolve a session token, enforcing both the idle timeout and the absolute
 *  lifetime. Returns null for anything expired, revoked or unknown. */
export async function resolveSession(token: string): Promise<ResolvedSession | null> {
  if (!token) return null;
  const now = new Date();

  return withAuthContext(async (tx) => {
    const session = await tx.session.findUnique({
      where: { tokenHash: hashToken(token) },
      select: {
        id: true, userId: true, organisationId: true, mfaSatisfied: true,
        expiresAt: true, revokedAt: true, lastSeenAt: true
      }
    });

    if (!session || session.revokedAt) return null;
    if (session.expiresAt < now) return null;
    if (now.getTime() - session.lastSeenAt.getTime() > IDLE_TIMEOUT_MS) {
      await tx.session.update({ where: { id: session.id }, data: { revokedAt: now } });
      return null;
    }

    // Touch, but only once a minute — a write on every request is wasteful.
    if (now.getTime() - session.lastSeenAt.getTime() > 60_000) {
      await tx.session.update({ where: { id: session.id }, data: { lastSeenAt: now } });
    }

    return {
      sessionId: session.id,
      userId: session.userId,
      organisationId: session.organisationId,
      mfaSatisfied: session.mfaSatisfied
    };
  });
}

export async function revokeSession(token: string): Promise<void> {
  await withAuthContext(async (tx) => {
    await tx.session.updateMany({
      where: { tokenHash: hashToken(token), revokedAt: null },
      data: { revokedAt: new Date() }
    });
  });
}

/** Revoke every session for a user — password change, removal from an
 *  organisation, or a report that a device was lost. */
export async function revokeAllSessionsForUser(userId: string): Promise<number> {
  return withAuthContext(async (tx) => {
    const { count } = await tx.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() }
    });
    return count;
  });
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env["NODE_ENV"] === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: ABSOLUTE_LIFETIME_MS / 1000
};

export function sessionCookieOptionsFor(expiresAt: Date) {
  return {
    ...sessionCookieOptions,
    maxAge: Math.max(60, Math.floor((expiresAt.getTime() - Date.now()) / 1000))
  };
}
