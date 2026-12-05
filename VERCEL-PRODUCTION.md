# Vercel Production & Infrastructure Setup

This deployment uses **Vercel (Pro required before commercial launch)** for Next.js (Node.js 24.x, London `lhr1`), **Supabase PostgreSQL (Pro, London `eu-west-2` target)** for database and RLS enforcement, **Cloudflare** for DNS and **private Cloudflare R2** for evidence storage, **Resend** (`eu-west-1`) for transactional email and delivery webhooks, and **Stripe** for subscription billing.

> **Important:** Do not enable commercial customer onboarding or upload real UKVI/employee evidence until every item in `docs/PRODUCTION_RUNBOOK.md` and the launch acceptance criteria has been verified.

---

## 1. Provision Production Services

1. **Supabase PostgreSQL (Pro, London `eu-west-2`):**
   - Separate migration/admin role (`DIRECT_DATABASE_URL`, port `5432`, `?sslmode=require`) from least-privilege application role `vw_app` (`DATABASE_URL`, Supavisor Transaction Pooler port `6543`, `?pgbouncer=true&connection_limit=1&sslmode=require`).
   - Enable daily automated backups (Supabase Pro) and configure independent encrypted off-platform `pg_dump` backups.
2. **Cloudflare R2 (Private Bucket, EU Jurisdiction):**
   - Create a private R2 bucket (never attach public custom domains or public buckets).
   - Create an R2 API token scoped with Object Read & Write exclusively to that bucket.
3. **Resend (`wf.vinceai.co.uk` verified, `eu-west-1`):**
   - Configure sending API key restricted to sending on `wf.vinceai.co.uk`.
   - Register webhook endpoint `https://wf.vinceai.co.uk/api/webhooks/resend` for `email.delivered`, `email.delivery_delayed`, `email.bounced`, `email.complained`, `email.failed`, and store the signing secret as `RESEND_WEBHOOK_SECRET`.
4. **Stripe (Live in Production, Test only in Preview):**
   - Bootstrap live products/prices (`sponsor_essential`, `sponsor_growth`, `sponsor_scale`) and ensure `STRIPE_PRICE_SPONSOR_SCALE_METERED` is configured so metered usage is recorded.
   - Register webhook `https://wf.vinceai.co.uk/api/webhooks/stripe` and store `STRIPE_WEBHOOK_SECRET`.

---

## 2. Vercel Environment Variables

Keep **Production** and **Preview** strictly isolated (never put live Stripe keys or production DB credentials into Preview).

```text
NODE_ENV=production
APP_URL=https://wf.vinceai.co.uk
ALLOW_PUBLIC_DEMO=false

# Least-privilege runtime role (`vw_app`) via Supavisor transaction pooler
DATABASE_URL=postgresql://vw_app.<project-ref>:<APP_PASSWORD>@<pooler-host>:6543/postgres?pgbouncer=true&connection_limit=1&sslmode=require
# Migration / admin owner role via session pooler or direct IPv6
DIRECT_DATABASE_URL=postgresql://postgres.<project-ref>:<OWNER_PASSWORD>@<pooler-host>:5432/postgres?sslmode=require

AUTH_SECRET=<openssl rand -base64 32>
MFA_ENCRYPTION_KEY=<openssl rand -base64 32>
CRON_SECRET=<openssl rand -hex 32>

RESEND_API_KEY=re_...
RESEND_FROM_EMAIL=VinceAI Workforce <noreply@wf.vinceai.co.uk>
RESEND_WEBHOOK_SECRET=whsec_...

STRIPE_SECRET_KEY=sk_live_...
STRIPE_PUBLISHABLE_KEY=pk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PRICE_SPONSOR_ESSENTIAL_BASE=price_...
STRIPE_PRICE_SPONSOR_ESSENTIAL_METERED=
STRIPE_PRICE_SPONSOR_GROWTH_BASE=price_...
STRIPE_PRICE_SPONSOR_GROWTH_METERED=
STRIPE_PRICE_SPONSOR_SCALE_BASE=price_...
STRIPE_PRICE_SPONSOR_SCALE_METERED=price_...

R2_ACCOUNT_ID=...
R2_ACCESS_KEY_ID=...
R2_SECRET_ACCESS_KEY=...
R2_BUCKET=vince-workforce-evidence

SELLER_VAT_REGISTERED=false
SELLER_VAT_NUMBER=
SELLER_LEGAL_NAME=VINCE AI LTD
SELLER_ADDRESS=128 City Road, London, EC1V 2NX, United Kingdom
```

Configure the same variable keys in **Preview** pointing to a dedicated staging/test Supabase branch, Stripe `sk_test_` / `pk_test_` keys, and a test R2 bucket.

---

## 3. Database Migration & Hardening Sequence

See `docs/PRODUCTION_RUNBOOK.md` for the safe baseline (`20260906000000_init`), encrypted backup, migration deployment, `vw_app` login grant, and London `eu-west-2` relocation procedure.

---

## 4. Deployment Gates

- Require passing GitHub Actions CI (`ci.yml`) and `CodeQL` before merging to `main` or promoting Production.
- Verify `/api/health` returns `200` and `/api/ready` reports `ready: true`.
- Verify end-to-end owner registration, MFA enrolment, recovery login, password reset, private document upload/download, and Stripe checkout/webhook idempotency on staging before enabling live customer traffic.
