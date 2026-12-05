# Vince AI Workforce — Production Operations & Migration Runbook

## 1. Onboarding Freeze Policy
Commercial customer onboarding and upload of live UKVI / Right-to-Work records must remain **disabled** until every check in Section 6 passes on the London production environment.

---

## 2. Supabase Database Architecture & London (`eu-west-2`) Relocation

### Why relocate from Tokyo (`ap-northeast-1`) to London (`eu-west-2`)
- Co-locates Postgres with Vercel London runtime (`lhr1`) and Resend (`eu-west-1`).
- Simplifies UK GDPR cross-border transfer governance for UK employee and sponsor records.
- Avoids relying on partial UK-Japan adequacy scope checks for private-sector subprocessing.

### Relocation & Migration Procedure
1. **Upgrade & Provision London Project (Supabase Pro, `eu-west-2`):**
   - Provision a new Supabase Pro project in `London (eu-west-2)`.
   - Keep `GIRSD's Database` completely separate—never share credentials or schemas across applications.
2. **Pre-migration Encrypted Backup of Existing Database (`fttzrpdflrgkgufzwzkb`):**
   ```bash
   pg_dump "$OLD_DIRECT_DATABASE_URL" --format=custom --no-owner --no-acl -f vince_backup.dump
   gpg --symmetric --cipher-algo AES256 vince_backup.dump
   shred -u vince_backup.dump || rm -P vince_backup.dump
   ```
3. **Restore into Isolated Staging / New London Project & Verify:**
   ```bash
   gpg --decrypt vince_backup.dump.gpg > vince_restore.dump
   pg_restore --dbname="$LONDON_DIRECT_DATABASE_URL" --clean --if-exists --no-owner --no-acl vince_restore.dump
   shred -u vince_restore.dump || rm -P vince_restore.dump
   ```
4. **Safe Prisma Baseline (if restoring an existing un-baselined Supabase DB):**
   - Verify whether `_prisma_migrations` exists:
     - If upgrading `fttzrpdflrgkgufzwzkb` directly before cutover, baseline the initial schema ONLY after backing up:
       ```bash
       pnpm --filter @vw/db exec prisma migrate resolve --applied 20260906000000_init --schema prisma/schema.prisma
       pnpm db:deploy
       pnpm db:harden
       pnpm --filter @vw/db exec prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --exit-code
       ```
     - On a brand-new empty London database, run `pnpm db:deploy && pnpm db:harden` cleanly (all 6 migrations apply from zero).

### Least-Privilege Runtime Role (`vw_app`)
All migrations create role `vw_app` (`NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS`) with RLS enforced across all 28 public tables, insert-only `AuditEvent`, append-only evidence triggers, and revoked `anon`/`authenticated`/`rls_auto_enable()` exposure.

Grant login access on the database once after deploying migrations (do not commit passwords):
```sql
ALTER ROLE vw_app WITH LOGIN PASSWORD '<STRONG_GENERATED_APP_PASSWORD>';
```
Configure Vercel **Production** with:
- **`DATABASE_URL`** = `postgresql://vw_app.<project-ref>:<APP_PASSWORD>@<london-pooler-host>:6543/postgres?pgbouncer=true&connection_limit=1&sslmode=require`
- **`DIRECT_DATABASE_URL`** = `postgresql://postgres.<project-ref>:<OWNER_PASSWORD>@<london-pooler-host>:5432/postgres?sslmode=require`

---

## 3. Private Cloudflare R2 Storage Setup
1. Enable **R2** in Vince AI's Cloudflare account and create private bucket `vince-workforce-evidence` with **EU jurisdiction**.
2. Keep **Public Access disabled** and do not map a public custom domain to the bucket.
3. Generate an R2 API Token (`Object Read & Write` scoped only to `vince-workforce-evidence`).
4. Add `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` to Vercel Production (and separate test bucket keys to Preview).

---

## 4. Vercel Cron, Resend & Stripe Webhooks
- **Vercel Cron:** `apps/web/vercel.json` schedules `GET /api/cron/compliance` daily at `07:00 UTC`. Set `CRON_SECRET` (`openssl rand -hex 32`) in Vercel Production (Vercel automatically passes `Authorization: Bearer $CRON_SECRET` when `CRON_SECRET` is defined).
- **Resend Webhooks:** Add `https://wf.vinceai.co.uk/api/webhooks/resend` in Resend Dashboard and store the signing secret as `RESEND_WEBHOOK_SECRET`. Once delivery monitoring confirms clean SPF/DKIM alignment, upgrade root domain DMARC from `p=none` to `p=quarantine` -> `p=reject`.
- **Stripe:** Ensure `STRIPE_PRICE_SPONSOR_SCALE_METERED` (`price_...`) is set alongside base prices and test live webhook delivery (`checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `invoice.upcoming`, `invoice.payment_failed`, `invoice.paid`).

---

## 5. GitHub Governance & Rollback Procedure
- Enable branch protection on `main`: require pull request review, require passing `CI` (`verify`) and `CodeQL` checks, disable force pushes, and block direct commits to `main`.
- **Rollback:**
  1. Never run destructive SQL rollbacks on live evidence tables (`AuditEvent`, `RightToWorkCheck`, `ImmigrationDocument`, `DocumentObject`).
  2. Promote the previous `READY` deployment in Vercel if an application regression appears.
  3. Restore from the encrypted backup or Supabase PITR/daily backup into an isolated target first, validate row counts and RLS policies, then swap traffic.

---

## 6. Production Launch Acceptance Checklist
- [ ] Vercel Pro active (`lhr1` region) with isolated Preview DB/test keys
- [ ] Supabase Pro active in London (`eu-west-2`) with daily backups + tested encrypted restore
- [ ] `DATABASE_URL` connected via `vw_app` least-privilege pooler (`6543`)
- [ ] All 6 Prisma migrations applied and `prisma migrate diff --exit-code` clean
- [ ] `/api/ready` returns HTTP `200` (`ready: true`)
- [ ] Cloudflare R2 private upload + short-lived signed download verified
- [ ] Resend webhook + SPF/DKIM/DMARC monitoring verified
- [ ] Stripe `sponsor_scale` metered item persistence + idempotent usage reporting verified
- [ ] GitHub `main` branch protection requiring CI + CodeQL enabled
