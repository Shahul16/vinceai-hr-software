import { NextResponse } from "next/server";
import {
  CronNotConfiguredError,
  CronUnauthorizedError,
  runDailyComplianceCron,
  verifyCronSecret
} from "@/lib/compliance-cron-service";
import { logEvent } from "@/lib/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handle(req: Request) {
  try {
    verifyCronSecret(req.headers.get("authorization"), process.env["CRON_SECRET"]);
  } catch (err) {
    if (err instanceof CronNotConfiguredError) {
      return NextResponse.json({ title: "Cron unavailable", status: 503, detail: err.message }, { status: 503 });
    }
    if (err instanceof CronUnauthorizedError) {
      return NextResponse.json({ title: "Unauthorized", status: 401 }, { status: 401 });
    }
    throw err;
  }

  try {
    const result = await runDailyComplianceCron();
    return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    logEvent("error", "api.cron.compliance.error", { error: err });
    return NextResponse.json({ title: "Cron execution failed", status: 500 }, { status: 500 });
  }
}

export async function GET(req: Request) {
  return handle(req);
}

export async function POST(req: Request) {
  return handle(req);
}
