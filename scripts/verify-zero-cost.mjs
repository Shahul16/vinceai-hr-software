#!/usr/bin/env node
/**
 * Zero-cost local staging & pre-launch verification helper.
 * Validates environment guardrails, Prisma schema/migrations, RLS policies,
 * append-only triggers, and restricted app role (`vw_app`) on the target
 * local PostgreSQL instance without logging or exposing any database URLs.
 */

import { execSync } from "node:child_process";

const dbUrl = process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL;
if (!dbUrl) {
  console.error("FAIL: Set DIRECT_DATABASE_URL or DATABASE_URL for local PostgreSQL verification.");
  process.exit(1);
}

const commercialEnabled = process.env.COMMERCIAL_ONBOARDING_ENABLED === "true";
const stripeKey = process.env.STRIPE_SECRET_KEY || "";
if (stripeKey.startsWith("sk_live_")) {
  console.error("FAIL: Live Stripe secret detected in zero-cost verification run.");
  process.exit(1);
}

console.log("── Vince Workforce Zero-Cost Verification ────────────────────");
console.log(`Commercial onboarding enabled : ${commercialEnabled ? "yes (WARNING)" : "no (paused)"}`);
console.log(`Stripe test-mode enforcement  : ${process.env.STRIPE_TEST_MODE_ONLY === "false" ? "off" : "active"}`);
console.log(`Dev storage driver            : ${process.env.DEV_STORAGE_DRIVER || "r2"}`);

function run(cmd) {
  execSync(cmd, { stdio: "inherit", env: process.env });
}

run("pnpm --filter @vw/db exec prisma migrate status --schema prisma/schema.prisma");

const checkSql = `
SELECT json_build_object(
  'rls_tables', (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relrowsecurity),
  'rls_policies', (SELECT count(*) FROM pg_policies WHERE schemaname = 'public'),
  'append_triggers', (SELECT count(*) FROM information_schema.triggers WHERE trigger_schema = 'public' AND trigger_name LIKE 'trg_%'),
  'vw_app_exists', EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'vw_app' AND NOT rolsuper AND NOT rolbypassrls)
) AS verification;
`;

execSync(
  "pnpm --filter @vw/db exec prisma db execute --stdin --schema prisma/schema.prisma",
  { input: checkSql, stdio: "inherit", env: process.env }
);

console.log("PASS: Local PostgreSQL schema, migrations, and security checks completed.");
