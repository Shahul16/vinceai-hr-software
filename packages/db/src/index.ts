import { PrismaClient } from "@prisma/client";

export * from "@prisma/client";

/**
 * The Prisma client, constructed LAZILY.
 *
 * `next build` imports every route module to collect page data. A client
 * constructed at module scope is therefore constructed during the build,
 * which means the build depends on the generated client and on a reachable
 * database — neither of which is true at build time on a hosting platform.
 * That produces the classic "@prisma/client did not initialize yet" deploy
 * failure, at a step where the error is not actually true.
 *
 * Deferring construction to first query means the build never touches
 * Prisma, and a genuinely broken database still fails fast at runtime —
 * where the error IS true, and where /api/health reports it honestly.
 *
 * The singleton also survives hot reload in development, which otherwise
 * exhausts the connection pool.
 */
const globalForPrisma = globalThis as unknown as { __vwPrisma?: PrismaClient };

function client(): PrismaClient {
  if (!globalForPrisma.__vwPrisma) {
    globalForPrisma.__vwPrisma = new PrismaClient({
      log: process.env["NODE_ENV"] === "development" ? ["warn", "error"] : ["error"]
    });
  }
  return globalForPrisma.__vwPrisma;
}

export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get: (_target, prop: string | symbol) => {
    const value = (client() as unknown as Record<string | symbol, unknown>)[prop];
    return typeof value === "function" ? value.bind(client()) : value;
  }
});

export * from "./tenancy";
export * from "./audit";
