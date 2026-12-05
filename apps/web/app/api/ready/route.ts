import { NextResponse } from "next/server";
import { prisma } from "@vw/db";
import { assertEnv } from "@/lib/env";
import { logEvent } from "@/lib/logger";
import { isR2Configured } from "@/lib/r2-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Production readiness check.
 * Reports boolean subsystem states without exposing configuration values, keys, or hostnames.
 */
export async function GET() {
  let envOk = false;
  try {
    assertEnv();
    envOk = true;
  } catch {
    envOk = false;
  }

  let dbOk = false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbOk = true;
  } catch (err) {
    logEvent("error", "ready.database_unreachable", { error: err });
  }

  const r2Ok = isR2Configured();
  const emailOk = Boolean(process.env["RESEND_API_KEY"] && process.env["RESEND_FROM_EMAIL"]);
  const billingOk = Boolean(
    process.env["STRIPE_SECRET_KEY"] &&
    process.env["STRIPE_PUBLISHABLE_KEY"] &&
    process.env["STRIPE_WEBHOOK_SECRET"]
  );
  const cronOk = Boolean(process.env["CRON_SECRET"] && process.env["CRON_SECRET"]!.length >= 16);

  const ready = envOk && dbOk && r2Ok && emailOk && billingOk && cronOk;
  return NextResponse.json(
    {
      ready,
      checks: {
        environment: envOk,
        database: dbOk,
        storage: r2Ok,
        email: emailOk,
        billing: billingOk,
        cron: cronOk
      }
    },
    { status: ready ? 200 : 503, headers: { "cache-control": "no-store" } }
  );
}
