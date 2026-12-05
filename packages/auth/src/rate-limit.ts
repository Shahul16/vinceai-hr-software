/**
 * Distributed authentication and endpoint throttling.
 *
 * Two independent limiters, because they defend against different attacks:
 *  - PER ACCOUNT, with progressive delay: stops someone grinding one
 *    account's password.
 *  - PER IP: stops credential stuffing, mass signups, and recovery-email abuse.
 *
 * Production uses `DbAttemptStore` (PostgreSQL `RateLimitBucket`) so counters
 * remain enforced across serverless instances and cold starts. `MemoryAttemptStore`
 * is kept strictly for unit tests and non-DB test harnesses.
 */

export interface AttemptRecord {
  count: number;
  firstAt: number;
  lockedUntil: number | null;
}

export interface AttemptStore {
  get(key: string): Promise<AttemptRecord | null>;
  set(key: string, value: AttemptRecord, ttlMs: number): Promise<void>;
  delete(key: string): Promise<void>;
}

export class MemoryAttemptStore implements AttemptStore {
  private readonly map = new Map<string, { value: AttemptRecord; expiresAt: number }>();

  async get(key: string) {
    const row = this.map.get(key);
    if (!row) return null;
    if (row.expiresAt < Date.now()) {
      this.map.delete(key);
      return null;
    }
    return row.value;
  }

  async set(key: string, value: AttemptRecord, ttlMs: number) {
    this.map.set(key, { value, expiresAt: Date.now() + ttlMs });
  }

  async delete(key: string) {
    this.map.delete(key);
  }
}

const WINDOW_MS = 15 * 60 * 1000;

/** Progressive delay, then lockout. Slows an attacker without permanently
 *  denying a legitimate user who mistyped their password a few times. */
function lockoutMsFor(attempt: number): number {
  if (attempt < 3) return 0;
  if (attempt < 5) return 5_000;
  if (attempt < 8) return 30_000;
  if (attempt < 10) return 5 * 60_000;
  return 30 * 60_000;
}

export interface ThrottleDecision {
  allowed: boolean;
  retryAfterMs: number;
  attemptsRemaining: number;
}

export async function checkThrottle(store: AttemptStore, key: string): Promise<ThrottleDecision> {
  const row = await store.get(key);
  if (!row) return { allowed: true, retryAfterMs: 0, attemptsRemaining: 10 };
  if (row.lockedUntil && row.lockedUntil > Date.now()) {
    return { allowed: false, retryAfterMs: row.lockedUntil - Date.now(), attemptsRemaining: 0 };
  }
  return { allowed: true, retryAfterMs: 0, attemptsRemaining: Math.max(0, 10 - row.count) };
}

export async function recordFailure(store: AttemptStore, key: string): Promise<ThrottleDecision> {
  const now = Date.now();
  const row = (await store.get(key)) ?? { count: 0, firstAt: now, lockedUntil: null };
  const expired = row.firstAt + WINDOW_MS < now;
  const count = expired ? 1 : row.count + 1;
  const firstAt = expired ? now : row.firstAt;
  const delay = lockoutMsFor(count);
  const lockedUntil = delay > 0 ? now + delay : null;

  await store.set(key, { count, firstAt, lockedUntil }, WINDOW_MS + delay);
  return { allowed: delay === 0, retryAfterMs: delay, attemptsRemaining: Math.max(0, 10 - count) };
}

/**
 * Fixed-window rate limiter for endpoints like signup and password recovery
 * where every attempt counts toward the quota even before a failure occurs.
 */
export async function consumeRateLimit(
  store: AttemptStore,
  key: string,
  options: { limit: number; windowMs: number }
): Promise<ThrottleDecision> {
  const now = Date.now();
  const existing = await store.get(key);
  if (existing && existing.lockedUntil && existing.lockedUntil > now) {
    return {
      allowed: false,
      retryAfterMs: existing.lockedUntil - now,
      attemptsRemaining: 0
    };
  }

  const expired = !existing || existing.firstAt + options.windowMs <= now;
  const firstAt = expired ? now : existing.firstAt;
  const count = expired ? 1 : existing.count + 1;
  const overLimit = count > options.limit;
  const retryAfterMs = overLimit ? Math.max(1000, firstAt + options.windowMs - now) : 0;
  const lockedUntil = overLimit ? now + retryAfterMs : null;

  await store.set(key, { count, firstAt, lockedUntil }, options.windowMs);
  return {
    allowed: !overLimit,
    retryAfterMs,
    attemptsRemaining: Math.max(0, options.limit - count)
  };
}

export const clearFailures = (store: AttemptStore, key: string) => store.delete(key);

export const accountKey = (email: string) => `login:account:${email.toLowerCase()}`;
export const ipKey = (ip: string) => `login:ip:${ip}`;
export const signupIpKey = (ip: string) => `signup:ip:${ip}`;
export const signupEmailKey = (email: string) => `signup:email:${email.toLowerCase()}`;
export const forgotIpKey = (ip: string) => `forgot:ip:${ip}`;
export const forgotEmailKey = (email: string) => `forgot:email:${email.toLowerCase()}`;
export const resetIpKey = (ip: string) => `reset:ip:${ip}`;
