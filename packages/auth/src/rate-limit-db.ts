import { withAuthContext } from "@vw/db";
import type { AttemptRecord, AttemptStore } from "./rate-limit";

/**
 * Durable PostgreSQL-backed rate limit store (`RateLimitBucket`).
 *
 * Works across Vercel serverless lambdas and survives cold starts without
 * requiring an external Redis dependency.
 */
export class DbAttemptStore implements AttemptStore {
  async get(key: string): Promise<AttemptRecord | null> {
    const now = new Date();
    return withAuthContext(async (tx) => {
      const row = await tx.rateLimitBucket.findUnique({ where: { key } });
      if (!row) return null;
      if (row.expiresAt <= now) {
        await tx.rateLimitBucket.deleteMany({ where: { key } });
        return null;
      }
      return {
        count: row.count,
        firstAt: row.firstAt.getTime(),
        lockedUntil: row.lockedUntil ? row.lockedUntil.getTime() : null
      };
    });
  }

  async set(key: string, value: AttemptRecord, ttlMs: number): Promise<void> {
    const expiresAt = new Date(Date.now() + Math.max(1_000, ttlMs));
    const firstAt = new Date(value.firstAt);
    const lockedUntil = value.lockedUntil ? new Date(value.lockedUntil) : null;

    await withAuthContext(async (tx) => {
      await tx.rateLimitBucket.upsert({
        where: { key },
        create: {
          key,
          count: value.count,
          firstAt,
          lockedUntil,
          expiresAt
        },
        update: {
          count: value.count,
          firstAt,
          lockedUntil,
          expiresAt
        }
      });
    });
  }

  async delete(key: string): Promise<void> {
    await withAuthContext(async (tx) => {
      await tx.rateLimitBucket.deleteMany({ where: { key } });
    });
  }
}
