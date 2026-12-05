# Vince Workforce — Zero-Cost ($0/month) Development & Testing Architecture

> **Status:** Active pre-launch staging / verification architecture (`fix/production-readiness`, PR #1)
> **Monthly additional spend:** **$0.00/month**
> **Commercial status:** Public workspace signup, commercial billing checkout, and real employee data processing remain **disabled** (`COMMERCIAL_ONBOARDING_ENABLED=false`) until UK GDPR residency, live migration sign-off, and commercial hosting are approved.

---

## 1. Free-Tier Component Inventory & Usage Boundaries

| Layer | Zero-Cost Setup | Monthly Cost | Guardrails & Limits |
| :--- | :--- | :---: | :--- |
| **Compute / Staging** | Local Next.js (`pnpm dev` / `next start`) + Vercel Hobby **strictly for non-commercial preview/staging verification** | £0 / $0 | Vercel Hobby permits **non-commercial use only**. Before any commercial launch or paid tenant access, commercial workloads require Vercel Pro or an approved UK/EU commercial host. |
| **Staging & CI Database** | Local PostgreSQL 16 (dev/integration) + GitHub Actions `postgres:16` service container | £0 / $0 | Runs all 6 Prisma migrations, `hardening.sql` (28 RLS tables/policies, `vw_app` non-superuser role, append-only triggers), and `postgres-security.integration.test.ts` on every test run. |
| **Existing Supabase DB** | Retained existing `vinceai-hr-software-db` (Tokyo `ap-northeast-1`) | £0 / $0 | Untouched without explicit approval. No live credentials rotated, no migrations executed remotely, `GIRSD` project strictly untouched. UK employee/right-to-work data MUST NOT be stored here prior to UK/EEA transfer controls & London migration approval. |
| **Object Storage** | `DEV_STORAGE_DRIVER=memory` (HMAC-signed ephemeral adapter) or free local S3 emulator via `R2_ENDPOINT` (e.g. MinIO/RustFS) | £0 / $0 | Cloudflare R2 billing is **not activated**. Production (`NODE_ENV=production` / `VERCEL_ENV=production`) without R2 credentials **fails closed** (`503 R2NotConfiguredError`). Zero local disk writes in app code. |
| **Email** | Resend Free tier (3,000 emails/month, EU West) | £0 / $0 | Used strictly for controlled pre-launch verification; inbound webhook handler fails closed unless `RESEND_WEBHOOK_SECRET` verifies Svix signatures. |
| **Payments** | Stripe **Test Mode only** (`sk_test_...`, `pk_test_...`) | £0 / $0 | `STRIPE_TEST_MODE_ONLY=true` and Vercel Preview guardrails refuse `sk_live_` keys at startup. Checkout & registration endpoints remain blocked (`503`) while `COMMERCIAL_ONBOARDING_ENABLED=false`. |
| **Security & CI** | GitHub Actions public repo free tier + CodeQL + `pnpm audit` + custom repo invariant checks | £0 / $0 | Enforces 0 known npm advisories, zero float in money paths, zero secret leaks, no disk writes in apps/packages, TypeScript, ESLint, Next build, and full Vitest + Postgres integration suite. |
| **Backups** | Manual AES-256-CBC encrypted dumps (`./scripts/backup-encrypted.sh`) | £0 / $0 | Uses `pg_dump --format=custom`, `openssl` PBKDF2-SHA256 encryption, `.sha256` sidecars, and automated `pg_restore --list` verification. |

---

## 2. Local Development & Staging Workflow

1. **Install & configure locally (no paid accounts):**
   ```bash
   pnpm install --frozen-lockfile
   cp .env.example .env.local
   # Start local PostgreSQL 16 (e.g., Homebrew postgresql@16 or local Docker Postgres)
   export DATABASE_URL="postgresql://postgres:postgres@localhost:5432/vince_workforce"
   export DIRECT_DATABASE_URL="$DATABASE_URL"
   ```
2. **Apply migrations and hardening SQL locally:**
   ```bash
   pnpm db:generate
   pnpm db:deploy
   pnpm db:harden
   pnpm verify:local
   ```
3. **Run the full verification & Postgres RLS integration suite locally:**
   ```bash
   TEST_DATABASE_URL="$DATABASE_URL" pnpm test
   ```
4. **Encrypted & HMAC-authenticated manual backup & restore check:**
   ```bash
   BACKUP_PASSPHRASE="your-strong-passphrase" ./scripts/backup-encrypted.sh ./backups
   BACKUP_PASSPHRASE="your-strong-passphrase" ./scripts/backup-encrypted.sh --verify ./backups/vince-workforce-<timestamp>.dump.enc
   RESTORE_CONFIRM=YES BACKUP_PASSPHRASE="your-strong-passphrase" ./scripts/backup-encrypted.sh --restore ./backups/vince-workforce-<timestamp>.dump.enc "$LOCAL_RESTORE_DATABASE_URL"
   ```
   Every backup writes `.dump.enc`, `.sha256`, and a PBKDF2-derived Encrypt-then-MAC `.hmac` tag verified with `timingSafeEqual` prior to decryption.

---

## 3. Approval Gates Before Any Live Change

The repository code is hardened, tested, and verified locally without mutating live infrastructure. **Explicit founder/CTO approval is required before executing any of the following actions:**

1. **Merging PR #1** (`fix/production-readiness` → `main` — note merging to `main` triggers an automatic Vercel Production deployment).
2. **Baseline + migrating live `vinceai-hr-software-db` (`fttzrpdflrgkgufzwzkb`)**: run `./scripts/backup-encrypted.sh` first, baseline existing initial schema via `prisma migrate resolve --applied 20260906000000_init` (`_prisma_migrations` is currently absent), then apply the remaining 6 pending migrations and `hardening.sql`.
3. **Updating live Vercel environment variables** (`DATABASE_URL` with least-privilege `vw_app`, rotated `DIRECT_DATABASE_URL` with secret comment cleared, `AUTH_SECRET`, `MFA_ENCRYPTION_KEY`, `CRON_SECRET`, `STRIPE_TEST_MODE_ONLY=true`, `COMMERCIAL_ONBOARDING_ENABLED=false`).
4. **Enabling real user onboarding or UK/EEA data residency migration** (requires London `eu-west-2` database provisioning, Cloudflare R2 EU jurisdiction bucket, and upgrade off non-commercial Vercel Hobby).
