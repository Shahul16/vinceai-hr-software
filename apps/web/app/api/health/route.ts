import { NextResponse } from "next/server";
import { prisma } from "@vw/db";
import { isDemoDeployment } from "@/lib/env";
import { logEvent } from "@/lib/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Health check for Vercel and uptime monitoring.
 * Intentionally excludes credentials, hostnames, connection strings, or internal errors.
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
    logEvent("error", "health.database_unreachable", {
      latencyMs: Date.now() - startedAt,
      error: err
    });
    return NextResponse.json(
      {
        status: "degraded",
        database: "unreachable",
        latencyMs: Date.now() - startedAt,
        detail: err instanceof Error ? err.name : "unknown"
      },
      { status: 503, headers: { "cache-control": "no-store" } }
    );
  }
}
