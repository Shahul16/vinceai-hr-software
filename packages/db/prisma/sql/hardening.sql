-- Hardening that Prisma's schema language cannot express.
-- Applied after the initial migration, in every environment.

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
CREATE OR REPLACE FUNCTION vw_append_only_supersede()
RETURNS TRIGGER AS $$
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
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS vw_rtw_append_only ON "RightToWorkCheck";
CREATE TRIGGER vw_rtw_append_only
  BEFORE UPDATE OR DELETE ON "RightToWorkCheck"
  FOR EACH ROW EXECUTE FUNCTION vw_append_only_supersede();

DROP TRIGGER IF EXISTS vw_immdoc_append_only ON "ImmigrationDocument";
CREATE TRIGGER vw_immdoc_append_only
  BEFORE UPDATE OR DELETE ON "ImmigrationDocument"
  FOR EACH ROW EXECUTE FUNCTION vw_append_only_supersede();

-- ── 3. Row Level Security ────────────────────────────────────────────────
-- Defence in depth. The repository layer is the primary control; this
-- catches an application bug that forgets to scope a query.
-- The application sets app.organisation_id per request.

ALTER TABLE "Employer"  ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Employee"  ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Obligation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AuditEvent" ENABLE ROW LEVEL SECURITY;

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

-- ── 4. Invoice numbers must be gap-free and sequential (UK VAT rule) ─────
CREATE SEQUENCE IF NOT EXISTS vw_invoice_number_seq START 1000;
