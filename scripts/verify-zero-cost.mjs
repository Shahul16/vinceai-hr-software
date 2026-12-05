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
DO $$
DECLARE
  rls_tables integer;
  rls_policies integer;
  append_triggers integer;
  vw_app_ok boolean;
BEGIN
  SELECT count(*) INTO rls_tables
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relrowsecurity;

  SELECT count(*) INTO rls_policies
    FROM pg_policies
   WHERE schemaname = 'public';

  SELECT count(*) INTO append_triggers
    FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public'
     AND NOT t.tgisinternal
     AND t.tgname IN (
       'vw_audit_insert_only',
       'vw_rtw_append_only',
       'vw_immdoc_append_only',
       'vw_docobj_append_only'
     );

  SELECT EXISTS (
    SELECT 1 FROM pg_roles
     WHERE rolname = 'vw_app' AND NOT rolsuper AND NOT rolbypassrls
  ) INTO vw_app_ok;

  IF rls_tables < 28 THEN
    RAISE EXCEPTION 'Expected >= 28 RLS-enabled tables, found %', rls_tables;
  END IF;
  IF rls_policies < 28 THEN
    RAISE EXCEPTION 'Expected >= 28 RLS policies, found %', rls_policies;
  END IF;
  IF append_triggers < 4 THEN
    RAISE EXCEPTION 'Expected 4 append-only triggers, found %', append_triggers;
  END IF;
  IF NOT vw_app_ok THEN
    RAISE EXCEPTION 'Restricted role vw_app is missing or misconfigured';
  END IF;
END $$;
`;

execSync(
  "pnpm --filter @vw/db exec prisma db execute --stdin --schema prisma/schema.prisma",
  { input: checkSql, stdio: "inherit", env: process.env }
);

console.log("PASS: Local PostgreSQL schema, migrations, >=28 RLS tables/policies, 4 append-only triggers, and vw_app role verified.");
