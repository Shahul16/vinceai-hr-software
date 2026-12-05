-- Prevent vw_app from altering evidence retention windows or physically deleting
-- evidence records even if app.retention_purge is set in the application session.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'vw_retention_admin') THEN
    CREATE ROLE vw_retention_admin NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
  END IF;
END $$;

REVOKE UPDATE ON "DocumentObject" FROM vw_app;
GRANT SELECT, INSERT, UPDATE ("supersededById", "deletedAt") ON "DocumentObject" TO vw_app;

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
