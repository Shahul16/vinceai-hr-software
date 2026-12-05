-- Production Security, Migration Reconciliation, Append-Only Evidence & Tenant RLS Hardening
-- Safe and idempotent across local PostgreSQL 16 and Supabase PostgreSQL 17.

-- ── 1. Missing FK indexes (Supabase Performance Advisor) ─────────────────
CREATE INDEX IF NOT EXISTS "Membership_employerId_idx"
  ON "Membership"("employerId");

CREATE INDEX IF NOT EXISTS "ProcessedWebhookEvent_organisationId_idx"
  ON "ProcessedWebhookEvent"("organisationId");

CREATE INDEX IF NOT EXISTS "ChangeProposal_detectionId_idx"
  ON "ChangeProposal"("detectionId");

CREATE INDEX IF NOT EXISTS "AuditEvent_employerId_idx"
  ON "AuditEvent"("employerId");

-- ── 2. Durable Rate Limiting, Private Document Objects, Email & Cron Logs ─
CREATE TABLE IF NOT EXISTS "RateLimitBucket" (
  "key"         TEXT NOT NULL,
  "count"       INTEGER NOT NULL DEFAULT 0,
  "firstAt"     TIMESTAMP(3) NOT NULL,
  "lockedUntil" TIMESTAMP(3),
  "expiresAt"   TIMESTAMP(3) NOT NULL,
  "updatedAt"   TIMESTAMP(3) NOT NULL,
  CONSTRAINT "RateLimitBucket_pkey" PRIMARY KEY ("key")
);

CREATE INDEX IF NOT EXISTS "RateLimitBucket_expiresAt_idx"
  ON "RateLimitBucket"("expiresAt");

CREATE TABLE IF NOT EXISTS "DocumentObject" (
  "id"               TEXT NOT NULL,
  "organisationId"   TEXT NOT NULL,
  "employerId"       TEXT NOT NULL,
  "employeeId"       TEXT NOT NULL,
  "category"         TEXT NOT NULL,
  "fileName"         TEXT NOT NULL,
  "mimeType"         TEXT NOT NULL,
  "sizeBytes"        INTEGER NOT NULL,
  "sha256"           TEXT NOT NULL,
  "r2Key"            TEXT NOT NULL,
  "uploadedByUserId" TEXT NOT NULL,
  "retainUntil"      DATE NOT NULL,
  "supersededById"   TEXT,
  "deletedAt"        TIMESTAMP(3),
  "createdAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DocumentObject_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "DocumentObject_r2Key_key"
  ON "DocumentObject"("r2Key");

CREATE INDEX IF NOT EXISTS "DocumentObject_organisationId_employerId_employeeId_idx"
  ON "DocumentObject"("organisationId", "employerId", "employeeId");

CREATE INDEX IF NOT EXISTS "DocumentObject_retainUntil_idx"
  ON "DocumentObject"("retainUntil");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'DocumentObject_organisationId_fkey') THEN
    ALTER TABLE "DocumentObject" ADD CONSTRAINT "DocumentObject_organisationId_fkey"
      FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'DocumentObject_employerId_fkey') THEN
    ALTER TABLE "DocumentObject" ADD CONSTRAINT "DocumentObject_employerId_fkey"
      FOREIGN KEY ("employerId") REFERENCES "Employer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'DocumentObject_employeeId_fkey') THEN
    ALTER TABLE "DocumentObject" ADD CONSTRAINT "DocumentObject_employeeId_fkey"
      FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "EmailEvent" (
  "id"            TEXT NOT NULL,
  "svixId"        TEXT NOT NULL,
  "resendEmailId" TEXT NOT NULL,
  "eventType"     TEXT NOT NULL,
  "recipient"     TEXT,
  "payload"       JSONB NOT NULL,
  "occurredAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EmailEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "EmailEvent_svixId_key"
  ON "EmailEvent"("svixId");

CREATE INDEX IF NOT EXISTS "EmailEvent_resendEmailId_idx"
  ON "EmailEvent"("resendEmailId");

CREATE INDEX IF NOT EXISTS "EmailEvent_eventType_occurredAt_idx"
  ON "EmailEvent"("eventType", "occurredAt");

CREATE TABLE IF NOT EXISTS "CronRun" (
  "id"         TEXT NOT NULL,
  "jobKey"     TEXT NOT NULL,
  "periodKey"  TEXT NOT NULL,
  "status"     TEXT NOT NULL,
  "summary"    JSONB,
  "startedAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "finishedAt" TIMESTAMP(3),
  CONSTRAINT "CronRun_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "CronRun_jobKey_periodKey_key"
  ON "CronRun"("jobKey", "periodKey");

-- ── 3. UK VAT sequential invoice number sequence ─────────────────────────
CREATE SEQUENCE IF NOT EXISTS "vw_invoice_number_seq" START 1000;

-- ── 4. Least-privilege application role (separate from migration owner) ──
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'vw_app') THEN
    CREATE ROLE vw_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
  END IF;
END $$;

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

REVOKE UPDATE, DELETE ON "AuditEvent" FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO vw_app;
GRANT USAGE, SELECT ON SEQUENCE "vw_invoice_number_seq" TO vw_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO vw_app;
REVOKE UPDATE, DELETE ON "AuditEvent" FROM vw_app;
GRANT SELECT, INSERT ON "AuditEvent" TO vw_app;
REVOKE DELETE ON "RightToWorkCheck", "ImmigrationDocument", "DocumentObject" FROM vw_app;
GRANT SELECT, INSERT, UPDATE ("supersededById") ON "RightToWorkCheck" TO vw_app;
GRANT SELECT, INSERT, UPDATE ("supersededById") ON "ImmigrationDocument" TO vw_app;
GRANT SELECT, INSERT, UPDATE ("supersededById", "deletedAt", "retainUntil") ON "DocumentObject" TO vw_app;

-- ── 5. Append-only audit & evidence triggers with controlled retention purge ─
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

CREATE OR REPLACE FUNCTION public.vw_append_only_supersede()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF current_setting('app.retention_purge', true) = 'authorized'
       AND to_jsonb(OLD) ? 'retainUntil'
       AND (to_jsonb(OLD)->>'retainUntil') IS NOT NULL
       AND (to_jsonb(OLD)->>'retainUntil')::date < CURRENT_DATE THEN
      RETURN OLD;
    END IF;
    RAISE EXCEPTION 'Rows in % are append-only and cannot be deleted prior to lawful retention expiry', TG_TABLE_NAME;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF row_to_json(NEW)::text IS DISTINCT FROM row_to_json(OLD)::text THEN
      -- Allow superseding linkage on append-only records.
      IF NEW."supersededById" IS DISTINCT FROM OLD."supersededById"
         AND to_jsonb(NEW) - 'supersededById' = to_jsonb(OLD) - 'supersededById' THEN
        RETURN NEW;
      END IF;
      -- Allow lawful retention extension or soft-deletion post-expiry on DocumentObject.
      IF TG_TABLE_NAME = 'DocumentObject' THEN
        IF (to_jsonb(NEW) - 'retainUntil' - 'deletedAt') = (to_jsonb(OLD) - 'retainUntil' - 'deletedAt') THEN
          IF (NEW."deletedAt" IS NOT DISTINCT FROM OLD."deletedAt")
             OR (current_setting('app.retention_purge', true) = 'authorized' AND OLD."retainUntil" < CURRENT_DATE) THEN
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

-- ── 6. Transaction-local tenant context helpers (safe under PgBouncer/Supavisor) ─
CREATE OR REPLACE FUNCTION public.vw_current_org_id()
RETURNS TEXT
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT NULLIF(current_setting('app.organisation_id', true), '');
$$;

CREATE OR REPLACE FUNCTION public.vw_current_user_id()
RETURNS TEXT
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT NULLIF(current_setting('app.user_id', true), '');
$$;

CREATE OR REPLACE FUNCTION public.vw_employer_in_scope(emp_id TEXT, org_id TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT org_id = NULLIF(current_setting('app.organisation_id', true), '')
    AND (
      NULLIF(current_setting('app.employer_ids', true), '') IS NULL
      OR emp_id = ANY(string_to_array(current_setting('app.employer_ids', true), ','))
    );
$$;

CREATE OR REPLACE FUNCTION public.vw_is_auth_lookup()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT current_setting('app.auth_lookup', true) = 'true';
$$;

CREATE OR REPLACE FUNCTION public.vw_is_billing_webhook()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT current_setting('app.billing_webhook', true) = 'true';
$$;

CREATE OR REPLACE FUNCTION public.vw_is_cron_job()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT current_setting('app.cron_job', true) = 'true';
$$;

-- ── 7. Enable RLS and attach explicit policies across ALL 28 public tables ─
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
