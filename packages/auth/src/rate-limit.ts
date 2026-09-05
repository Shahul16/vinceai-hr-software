/**
 * Login throttling.
 *
 * Two independent limiters, because they defend against different attacks:
 *  - PER ACCOUNT, with progressive delay: stops someone grinding one
 *    account's password.
 *  - PER IP: stops credential stuffing, where an attacker tries one password
 *    against thousands of accounts and never trips a per-account limit.
 *
 * The in-memory store below is correct for a single instance and WRONG for a
 * horizontally-scaled deployment, where each instance would keep its own
 * counters and the effective limit multiplies by the instance count. Swap
 * `MemoryAttemptStore` for a Redis-backed one before scaling out — the
 * interface exists so that is a drop-in change.
 */

export interface AttemptStore {
  get(key: string): Promise<{ count: number; firstAt: number; lockedUntil: number | null } | null>;
  set(key: string, value: { count: number; firstAt: number; lockedUntil: number | null }, ttlMs: number): Promise<void>;
  delete(key: string): Promise<void>;
}

export class MemoryAttemptStore implements AttemptStore {
  private readonly map = new Map<string, { value: { count: number; firstAt: number; lockedUntil: number | null }; expiresAt: number }>();

  async get(key: string) {
    const row = this.map.get(key);
    if (!row) return null;
    if (row.expiresAt < Date.now()) { this.map.delete(key); return null; }
    return row.value;
  }
  async set(key: string, value: { count: number; firstAt: number; lockedUntil: number | null }, ttlMs: number) {
    this.map.set(key, { value, expiresAt: Date.now() + ttlMs });
  }
  async delete(key: string) { this.map.delete(key); }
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
  const count = row.firstAt + WINDOW_MS < now ? 1 : row.count + 1;
  const firstAt = row.firstAt + WINDOW_MS < now ? now : row.firstAt;
  const delay = lockoutMsFor(count);
  const lockedUntil = delay > 0 ? now + delay : null;

  await store.set(key, { count, firstAt, lockedUntil }, WINDOW_MS + delay);
  return { allowed: delay === 0, retryAfterMs: delay, attemptsRemaining: Math.max(0, 10 - count) };
}

export const clearFailures = (store: AttemptStore, key: string) => store.delete(key);

export const accountKey = (email: string) => `login:account:${email.toLowerCase()}`;
export const ipKey = (ip: string) => `login:ip:${ip}`;
