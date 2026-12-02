import { NextResponse } from "next/server";
import { prisma } from "@vw/db";
import { isDemoDeployment } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Health check for Vercel and uptime monitoring.
 *
 * It checks the database, deliberately. A process that is up but cannot
 * reach Postgres cannot compute a deadline or record a discharge — it looks
 * healthy while being useless. Routing/monitors should not mark a deploy
 * ready simply because the process started.
 *
 * Kept cheap (`SELECT 1`) so it can be polled frequently.
 */
export async function GET() {
  if (isDemoDeployment()) {
    return NextResponse.json(
      { status: "ok", mode: "public-demo", database: "not-configured" },
      { status: 200, headers: { "cache-control": "no-store" } }
    );
  }
  const startedAt = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json(
      { status: "ok", database: "reachable", latencyMs: Date.now() - startedAt },
      { status: 200, headers: { "cache-control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      {
        status: "degraded",
        database: "unreachable",
        latencyMs: Date.now() - startedAt,
        // No connection string, no credentials — a health endpoint is
        // usually unauthenticated.
        detail: err instanceof Error ? err.name : "unknown"
      },
      { status: 503, headers: { "cache-control": "no-store" } }
    );
  }
}
