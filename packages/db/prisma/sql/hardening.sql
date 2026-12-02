-- Hardening that Prisma's schema language cannot express.
-- Safe and idempotent across local Postgres, Neon, and Supabase.

-- ── 1. Audit events are insert-only ──────────────────────────────────────
-- A bug must not be able to rewrite history, even accidentally.
REVOKE UPDATE, DELETE ON "AuditEvent" FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'vw_app') THEN
    REVOKE UPDATE, DELETE ON "AuditEvent" FROM vw_app;
    GRANT INSERT, SELECT ON "AuditEvent" TO vw_app;
  END IF;
END $$;

-- ── 2. Right-to-work checks and immigration documents are append-only ────
-- A correction is a NEW row referencing the old one. Superseding is the only
-- update, and it may only ever set supersededById.
-- Explicit empty search_path prevents search-path hijacking (Supabase Advisor).
CREATE OR REPLACE FUNCTION public.vw_append_only_supersede()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Rows in % are append-only and cannot be deleted', TG_TABLE_NAME;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF row_to_json(NEW)::text IS DISTINCT FROM row_to_json(OLD)::text THEN
      IF NEW."supersededById" IS DISTINCT FROM OLD."supersededById"
         AND to_jsonb(NEW) - 'supersededById' = to_jsonb(OLD) - 'supersededById' THEN
        RETURN NEW;   -- superseding only: allowed
      END IF;
      RAISE EXCEPTION 'Rows in % are append-only; supersede instead of editing', TG_TABLE_NAME;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS vw_rtw_append_only ON "RightToWorkCheck";
CREATE TRIGGER vw_rtw_append_only
  BEFORE UPDATE OR DELETE ON "RightToWorkCheck"
  FOR EACH ROW EXECUTE FUNCTION public.vw_append_only_supersede();

DROP TRIGGER IF EXISTS vw_immdoc_append_only ON "ImmigrationDocument";
CREATE TRIGGER vw_immdoc_append_only
  BEFORE UPDATE OR DELETE ON "ImmigrationDocument"
  FOR EACH ROW EXECUTE FUNCTION public.vw_append_only_supersede();

-- ── 3. Lock down Supabase Data API (anon / authenticated) ────────────────
-- Vince AI Workforce accesses Postgres strictly server-side via Prisma and
-- tenant-scoped repositories. In Supabase, tables in `public` are exposed to
-- the PostgREST Data API by default unless RLS is enabled and API roles are
-- revoked. This block prevents any direct public API read/write on all tables.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
    REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated;
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM authenticated;
    REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM authenticated;
  END IF;
END $$;

-- ── 4. Row Level Security across EVERY table in public ───────────────────
-- Enables RLS on all 24 Prisma tables so Supabase Security Advisor reports zero
-- unguarded tables. Server-side Prisma (postgres/service role) keeps full
-- repository access, while tenant-scoped policies defend core tables.
ALTER TABLE "Organisation"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "User"                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PasswordResetToken"    ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RecoveryCode"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Session"               ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Membership"            ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Employer"              ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Employee"              ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SponsorLicence"        ENABLE ROW LEVEL SECURITY;
ALTER TABLE "KeyPersonnel"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SponsoredWorker"       ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RightToWorkCheck"      ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ImmigrationDocument"   ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Absence"               ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Obligation"            ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Subscription"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "UsageRecord"           ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Invoice"               ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ProcessedWebhookEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WatchedSource"         ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ChangeDetection"       ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ChangeProposal"        ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RuleVersion"           ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AuditEvent"            ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation ON "Employer";
CREATE POLICY tenant_isolation ON "Employer"
  USING ("organisationId" = current_setting('app.organisation_id', true));

DROP POLICY IF EXISTS tenant_isolation ON "Obligation";
CREATE POLICY tenant_isolation ON "Obligation"
  USING ("employerId" IN (
    SELECT id FROM "Employer" WHERE "organisationId" = current_setting('app.organisation_id', true)
  ));

DROP POLICY IF EXISTS tenant_isolation ON "Employee";
CREATE POLICY tenant_isolation ON "Employee"
  USING ("employerId" IN (
    SELECT id FROM "Employer" WHERE "organisationId" = current_setting('app.organisation_id', true)
  ));

DROP POLICY IF EXISTS tenant_isolation ON "AuditEvent";
CREATE POLICY tenant_isolation ON "AuditEvent"
  USING ("organisationId" = current_setting('app.organisation_id', true));

-- ── 5. Invoice numbers must be gap-free and sequential (UK VAT rule) ─────
CREATE SEQUENCE IF NOT EXISTS vw_invoice_number_seq START 1000;
