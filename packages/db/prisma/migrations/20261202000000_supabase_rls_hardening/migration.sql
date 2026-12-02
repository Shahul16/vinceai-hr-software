-- Supabase Security & RLS Hardening
-- Idempotent migration enabling RLS across all 24 public Prisma tables,
-- hardening vw_append_only_supersede() search_path, and revoking public
-- PostgREST (anon / authenticated) privileges where Supabase roles exist.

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
        RETURN NEW;
      END IF;
      RAISE EXCEPTION 'Rows in % are append-only; supersede instead of editing', TG_TABLE_NAME;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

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
