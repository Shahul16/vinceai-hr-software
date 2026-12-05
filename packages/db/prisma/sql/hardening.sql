-- Hardening that Prisma's schema language cannot express.
-- Safe and idempotent across local PostgreSQL 16 and Supabase PostgreSQL 17.

-- ── 1. Audit events are insert-only ──────────────────────────────────────
REVOKE UPDATE, DELETE ON "AuditEvent" FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.vw_append_only_audit()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'Rows in % are insert-only and cannot be updated or deleted', TG_TABLE_NAME;
END;
$$;

DROP TRIGGER IF EXISTS vw_audit_insert_only ON "AuditEvent";
CREATE TRIGGER vw_audit_insert_only
  BEFORE UPDATE OR DELETE ON "AuditEvent"
  FOR EACH ROW EXECUTE FUNCTION public.vw_append_only_audit();

-- ── 2. Evidence records are append-only with lawful retention purge ──────
CREATE OR REPLACE FUNCTION public.vw_append_only_supersede()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF current_user <> 'vw_app'
       AND current_setting('app.retention_purge', true) = 'authorized'
       AND to_jsonb(OLD) ? 'retainUntil'
       AND (to_jsonb(OLD)->>'retainUntil') IS NOT NULL
       AND (to_jsonb(OLD)->>'retainUntil')::date < CURRENT_DATE THEN
      RETURN OLD;
    END IF;
    RAISE EXCEPTION 'Rows in % are append-only and cannot be deleted prior to lawful retention expiry', TG_TABLE_NAME;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF row_to_json(NEW)::text IS DISTINCT FROM row_to_json(OLD)::text THEN
      IF NEW."supersededById" IS DISTINCT FROM OLD."supersededById"
         AND to_jsonb(NEW) - 'supersededById' = to_jsonb(OLD) - 'supersededById' THEN
        RETURN NEW;
      END IF;
      IF TG_TABLE_NAME = 'DocumentObject' THEN
        IF NEW."retainUntil" IS DISTINCT FROM OLD."retainUntil" THEN
          IF current_user = 'vw_app' OR NEW."retainUntil" < OLD."retainUntil" THEN
            RAISE EXCEPTION 'Statutory retainUntil on DocumentObject cannot be shortened or modified by vw_app';
          END IF;
        END IF;
        IF (to_jsonb(NEW) - 'retainUntil' - 'deletedAt') = (to_jsonb(OLD) - 'retainUntil' - 'deletedAt') THEN
          IF (NEW."deletedAt" IS NOT DISTINCT FROM OLD."deletedAt")
             OR (
               OLD."deletedAt" IS NULL
               AND NEW."deletedAt" IS NOT NULL
               AND current_setting('app.retention_purge', true) = 'authorized'
               AND OLD."retainUntil" < CURRENT_DATE
             ) THEN
            RETURN NEW;
          END IF;
        END IF;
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

DROP TRIGGER IF EXISTS vw_docobj_append_only ON "DocumentObject";
CREATE TRIGGER vw_docobj_append_only
  BEFORE UPDATE OR DELETE ON "DocumentObject"
  FOR EACH ROW EXECUTE FUNCTION public.vw_append_only_supersede();

-- ── 3. Least-privilege application role & Data API lockdown ──────────────
CREATE SEQUENCE IF NOT EXISTS "vw_invoice_number_seq" START 1000;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'vw_app') THEN
    CREATE ROLE vw_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'vw_retention_admin') THEN
    CREATE ROLE vw_retention_admin NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
  END IF;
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
  IF EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'rls_auto_enable'
  ) THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.rls_auto_enable() FROM PUBLIC';
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
      EXECUTE 'REVOKE ALL ON FUNCTION public.rls_auto_enable() FROM anon';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
      EXECUTE 'REVOKE ALL ON FUNCTION public.rls_auto_enable() FROM authenticated';
    END IF;
  END IF;
END $$;

GRANT USAGE ON SCHEMA public TO vw_app;
GRANT USAGE, SELECT ON SEQUENCE "vw_invoice_number_seq" TO vw_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO vw_app;
REVOKE UPDATE, DELETE ON "AuditEvent" FROM vw_app;
GRANT SELECT, INSERT ON "AuditEvent" TO vw_app;
REVOKE DELETE ON "RightToWorkCheck", "ImmigrationDocument", "DocumentObject" FROM vw_app;
REVOKE UPDATE ON "DocumentObject" FROM vw_app;
GRANT SELECT, INSERT, UPDATE ("supersededById") ON "RightToWorkCheck" TO vw_app;
GRANT SELECT, INSERT, UPDATE ("supersededById") ON "ImmigrationDocument" TO vw_app;
GRANT SELECT, INSERT, UPDATE ("supersededById", "deletedAt") ON "DocumentObject" TO vw_app;

-- ── 4. Tenant RLS context helper functions ───────────────────────────────
CREATE OR REPLACE FUNCTION public.vw_current_org_id()
RETURNS TEXT LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT NULLIF(current_setting('app.organisation_id', true), '');
$$;

CREATE OR REPLACE FUNCTION public.vw_current_user_id()
RETURNS TEXT LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT NULLIF(current_setting('app.user_id', true), '');
$$;

CREATE OR REPLACE FUNCTION public.vw_employer_in_scope(emp_id TEXT, org_id TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT org_id = NULLIF(current_setting('app.organisation_id', true), '')
    AND (
      NULLIF(current_setting('app.employer_ids', true), '') IS NULL
      OR emp_id = ANY(string_to_array(current_setting('app.employer_ids', true), ','))
    );
$$;

CREATE OR REPLACE FUNCTION public.vw_is_auth_lookup()
RETURNS BOOLEAN LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT current_setting('app.auth_lookup', true) = 'true';
$$;

CREATE OR REPLACE FUNCTION public.vw_is_billing_webhook()
RETURNS BOOLEAN LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT current_setting('app.billing_webhook', true) = 'true';
$$;

CREATE OR REPLACE FUNCTION public.vw_is_cron_job()
RETURNS BOOLEAN LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT current_setting('app.cron_job', true) = 'true';
$$;

-- ── 5. Row Level Security across EVERY table in public ───────────────────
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
ALTER TABLE "DocumentObject"        ENABLE ROW LEVEL SECURITY;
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
ALTER TABLE "RateLimitBucket"       ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EmailEvent"            ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CronRun"               ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation ON "Organisation";
CREATE POLICY tenant_isolation ON "Organisation"
  FOR ALL TO vw_app
  USING ("id" = public.vw_current_org_id() OR public.vw_is_auth_lookup() OR public.vw_is_billing_webhook() OR public.vw_is_cron_job())
  WITH CHECK ("id" = public.vw_current_org_id() OR public.vw_is_auth_lookup());

DROP POLICY IF EXISTS user_isolation ON "User";
CREATE POLICY user_isolation ON "User"
  FOR ALL TO vw_app
  USING ("id" = public.vw_current_user_id() OR public.vw_is_auth_lookup() OR public.vw_is_cron_job())
  WITH CHECK ("id" = public.vw_current_user_id() OR public.vw_is_auth_lookup());

DROP POLICY IF EXISTS password_reset_isolation ON "PasswordResetToken";
CREATE POLICY password_reset_isolation ON "PasswordResetToken"
  FOR ALL TO vw_app
  USING ("userId" = public.vw_current_user_id() OR public.vw_is_auth_lookup())
  WITH CHECK ("userId" = public.vw_current_user_id() OR public.vw_is_auth_lookup());

DROP POLICY IF EXISTS recovery_code_isolation ON "RecoveryCode";
CREATE POLICY recovery_code_isolation ON "RecoveryCode"
  FOR ALL TO vw_app
  USING ("userId" = public.vw_current_user_id() OR public.vw_is_auth_lookup())
  WITH CHECK ("userId" = public.vw_current_user_id() OR public.vw_is_auth_lookup());

DROP POLICY IF EXISTS session_isolation ON "Session";
CREATE POLICY session_isolation ON "Session"
  FOR ALL TO vw_app
  USING ("userId" = public.vw_current_user_id() OR public.vw_is_auth_lookup())
  WITH CHECK ("userId" = public.vw_current_user_id() OR public.vw_is_auth_lookup());

DROP POLICY IF EXISTS tenant_isolation ON "Membership";
CREATE POLICY tenant_isolation ON "Membership"
  FOR ALL TO vw_app
  USING ("organisationId" = public.vw_current_org_id() OR "userId" = public.vw_current_user_id() OR public.vw_is_auth_lookup())
  WITH CHECK ("organisationId" = public.vw_current_org_id() OR public.vw_is_auth_lookup());

DROP POLICY IF EXISTS tenant_isolation ON "Employer";
CREATE POLICY tenant_isolation ON "Employer"
  FOR ALL TO vw_app
  USING (public.vw_employer_in_scope("id", "organisationId") OR public.vw_is_auth_lookup() OR public.vw_is_cron_job())
  WITH CHECK (public.vw_employer_in_scope("id", "organisationId") OR public.vw_is_auth_lookup());

DROP POLICY IF EXISTS tenant_isolation ON "Employee";
CREATE POLICY tenant_isolation ON "Employee"
  FOR ALL TO vw_app
  USING (
    EXISTS (
      SELECT 1 FROM public."Employer" e
      WHERE e."id" = "Employee"."employerId" AND public.vw_employer_in_scope(e."id", e."organisationId")
    ) OR public.vw_is_cron_job()
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public."Employer" e
      WHERE e."id" = "Employee"."employerId" AND public.vw_employer_in_scope(e."id", e."organisationId")
    )
  );

DROP POLICY IF EXISTS tenant_isolation ON "SponsorLicence";
CREATE POLICY tenant_isolation ON "SponsorLicence"
  FOR ALL TO vw_app
  USING (
    EXISTS (
      SELECT 1 FROM public."Employer" e
      WHERE e."id" = "SponsorLicence"."employerId" AND public.vw_employer_in_scope(e."id", e."organisationId")
    ) OR public.vw_is_cron_job()
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public."Employer" e
      WHERE e."id" = "SponsorLicence"."employerId" AND public.vw_employer_in_scope(e."id", e."organisationId")
    )
  );

DROP POLICY IF EXISTS tenant_isolation ON "KeyPersonnel";
CREATE POLICY tenant_isolation ON "KeyPersonnel"
  FOR ALL TO vw_app
  USING (
    EXISTS (
      SELECT 1 FROM public."SponsorLicence" sl
      JOIN public."Employer" e ON e."id" = sl."employerId"
      WHERE sl."id" = "KeyPersonnel"."sponsorLicenceId" AND public.vw_employer_in_scope(e."id", e."organisationId")
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public."SponsorLicence" sl
      JOIN public."Employer" e ON e."id" = sl."employerId"
      WHERE sl."id" = "KeyPersonnel"."sponsorLicenceId" AND public.vw_employer_in_scope(e."id", e."organisationId")
    )
  );

DROP POLICY IF EXISTS tenant_isolation ON "SponsoredWorker";
CREATE POLICY tenant_isolation ON "SponsoredWorker"
  FOR ALL TO vw_app
  USING (
    EXISTS (
      SELECT 1 FROM public."Employee" emp
      JOIN public."Employer" e ON e."id" = emp."employerId"
      WHERE emp."id" = "SponsoredWorker"."employeeId" AND public.vw_employer_in_scope(e."id", e."organisationId")
    ) OR public.vw_is_cron_job()
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public."Employee" emp
      JOIN public."Employer" e ON e."id" = emp."employerId"
      WHERE emp."id" = "SponsoredWorker"."employeeId" AND public.vw_employer_in_scope(e."id", e."organisationId")
    )
  );

DROP POLICY IF EXISTS tenant_isolation ON "RightToWorkCheck";
CREATE POLICY tenant_isolation ON "RightToWorkCheck"
  FOR ALL TO vw_app
  USING (
    EXISTS (
      SELECT 1 FROM public."Employee" emp
      JOIN public."Employer" e ON e."id" = emp."employerId"
      WHERE emp."id" = "RightToWorkCheck"."employeeId" AND public.vw_employer_in_scope(e."id", e."organisationId")
    ) OR public.vw_is_cron_job()
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public."Employee" emp
      JOIN public."Employer" e ON e."id" = emp."employerId"
      WHERE emp."id" = "RightToWorkCheck"."employeeId" AND public.vw_employer_in_scope(e."id", e."organisationId")
    )
  );

DROP POLICY IF EXISTS tenant_isolation ON "ImmigrationDocument";
CREATE POLICY tenant_isolation ON "ImmigrationDocument"
  FOR ALL TO vw_app
  USING (
    EXISTS (
      SELECT 1 FROM public."Employee" emp
      JOIN public."Employer" e ON e."id" = emp."employerId"
      WHERE emp."id" = "ImmigrationDocument"."employeeId" AND public.vw_employer_in_scope(e."id", e."organisationId")
    ) OR public.vw_is_cron_job()
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public."Employee" emp
      JOIN public."Employer" e ON e."id" = emp."employerId"
      WHERE emp."id" = "ImmigrationDocument"."employeeId" AND public.vw_employer_in_scope(e."id", e."organisationId")
    )
  );

DROP POLICY IF EXISTS tenant_isolation ON "DocumentObject";
CREATE POLICY tenant_isolation ON "DocumentObject"
  FOR ALL TO vw_app
  USING (public.vw_employer_in_scope("employerId", "organisationId") OR public.vw_is_cron_job())
  WITH CHECK (public.vw_employer_in_scope("employerId", "organisationId"));

DROP POLICY IF EXISTS tenant_isolation ON "Absence";
CREATE POLICY tenant_isolation ON "Absence"
  FOR ALL TO vw_app
  USING (
    EXISTS (
      SELECT 1 FROM public."Employee" emp
      JOIN public."Employer" e ON e."id" = emp."employerId"
      WHERE emp."id" = "Absence"."employeeId" AND public.vw_employer_in_scope(e."id", e."organisationId")
    ) OR public.vw_is_cron_job()
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public."Employee" emp
      JOIN public."Employer" e ON e."id" = emp."employerId"
      WHERE emp."id" = "Absence"."employeeId" AND public.vw_employer_in_scope(e."id", e."organisationId")
    )
  );

DROP POLICY IF EXISTS tenant_isolation ON "Obligation";
CREATE POLICY tenant_isolation ON "Obligation"
  FOR ALL TO vw_app
  USING (
    EXISTS (
      SELECT 1 FROM public."Employer" e
      WHERE e."id" = "Obligation"."employerId" AND public.vw_employer_in_scope(e."id", e."organisationId")
    ) OR public.vw_is_cron_job()
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public."Employer" e
      WHERE e."id" = "Obligation"."employerId" AND public.vw_employer_in_scope(e."id", e."organisationId")
    ) OR public.vw_is_cron_job()
  );

DROP POLICY IF EXISTS tenant_isolation ON "Subscription";
CREATE POLICY tenant_isolation ON "Subscription"
  FOR ALL TO vw_app
  USING ("organisationId" = public.vw_current_org_id() OR public.vw_is_billing_webhook() OR public.vw_is_cron_job())
  WITH CHECK ("organisationId" = public.vw_current_org_id() OR public.vw_is_billing_webhook());

DROP POLICY IF EXISTS tenant_isolation ON "UsageRecord";
CREATE POLICY tenant_isolation ON "UsageRecord"
  FOR ALL TO vw_app
  USING (
    EXISTS (
      SELECT 1 FROM public."Subscription" s
      WHERE s."id" = "UsageRecord"."subscriptionId"
        AND (s."organisationId" = public.vw_current_org_id() OR public.vw_is_billing_webhook() OR public.vw_is_cron_job())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public."Subscription" s
      WHERE s."id" = "UsageRecord"."subscriptionId"
        AND (s."organisationId" = public.vw_current_org_id() OR public.vw_is_billing_webhook() OR public.vw_is_cron_job())
    )
  );

DROP POLICY IF EXISTS tenant_isolation ON "Invoice";
CREATE POLICY tenant_isolation ON "Invoice"
  FOR ALL TO vw_app
  USING ("organisationId" = public.vw_current_org_id() OR public.vw_is_billing_webhook())
  WITH CHECK ("organisationId" = public.vw_current_org_id() OR public.vw_is_billing_webhook());

DROP POLICY IF EXISTS tenant_isolation ON "ProcessedWebhookEvent";
CREATE POLICY tenant_isolation ON "ProcessedWebhookEvent"
  FOR ALL TO vw_app
  USING (("organisationId" IS NOT NULL AND "organisationId" = public.vw_current_org_id()) OR public.vw_is_billing_webhook())
  WITH CHECK (public.vw_is_billing_webhook());

DROP POLICY IF EXISTS tenant_isolation ON "AuditEvent";
CREATE POLICY tenant_isolation ON "AuditEvent"
  FOR ALL TO vw_app
  USING (
    "organisationId" = public.vw_current_org_id()
    AND (
      "employerId" IS NULL
      OR NULLIF(current_setting('app.employer_ids', true), '') IS NULL
      OR "employerId" = ANY(string_to_array(current_setting('app.employer_ids', true), ','))
    )
  )
  WITH CHECK (
    ("organisationId" = public.vw_current_org_id() AND ("employerId" IS NULL OR public.vw_employer_in_scope("employerId", "organisationId")))
    OR public.vw_is_auth_lookup()
    OR public.vw_is_cron_job()
  );

DROP POLICY IF EXISTS system_access ON "RateLimitBucket";
CREATE POLICY system_access ON "RateLimitBucket"
  FOR ALL TO vw_app
  USING (public.vw_is_auth_lookup() OR public.vw_is_cron_job())
  WITH CHECK (public.vw_is_auth_lookup() OR public.vw_is_cron_job());

DROP POLICY IF EXISTS system_access ON "EmailEvent";
CREATE POLICY system_access ON "EmailEvent"
  FOR ALL TO vw_app
  USING (public.vw_is_billing_webhook() OR public.vw_is_cron_job())
  WITH CHECK (public.vw_is_billing_webhook() OR public.vw_is_cron_job());

DROP POLICY IF EXISTS system_access ON "CronRun";
CREATE POLICY system_access ON "CronRun"
  FOR ALL TO vw_app
  USING (public.vw_is_cron_job())
  WITH CHECK (public.vw_is_cron_job());

DROP POLICY IF EXISTS regwatch_access ON "WatchedSource";
CREATE POLICY regwatch_access ON "WatchedSource"
  FOR ALL TO vw_app
  USING (public.vw_current_org_id() IS NOT NULL OR public.vw_is_cron_job())
  WITH CHECK (public.vw_is_cron_job());

DROP POLICY IF EXISTS regwatch_access ON "ChangeDetection";
CREATE POLICY regwatch_access ON "ChangeDetection"
  FOR ALL TO vw_app
  USING (public.vw_current_org_id() IS NOT NULL OR public.vw_is_cron_job())
  WITH CHECK (public.vw_is_cron_job());

DROP POLICY IF EXISTS regwatch_access ON "ChangeProposal";
CREATE POLICY regwatch_access ON "ChangeProposal"
  FOR ALL TO vw_app
  USING (public.vw_current_org_id() IS NOT NULL OR public.vw_is_cron_job())
  WITH CHECK (public.vw_is_cron_job());

DROP POLICY IF EXISTS regwatch_access ON "RuleVersion";
CREATE POLICY regwatch_access ON "RuleVersion"
  FOR ALL TO vw_app
  USING (public.vw_current_org_id() IS NOT NULL OR public.vw_is_cron_job())
  WITH CHECK (public.vw_is_cron_job());
