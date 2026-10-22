# Vercel production setup

This deployment uses Vercel for the Next.js application, Neon for PostgreSQL,
Cloudflare R2 for documents, Resend for transactional email and Stripe for
billing.

## 1. Provision services

Create production resources before promoting the application:

1. **Neon**: create a production PostgreSQL database and keep both the pooled
   and direct connection strings. Use the pooled string for `DATABASE_URL` and
   the direct string for `DIRECT_DATABASE_URL`.
2. **Cloudflare R2**: create a private bucket and an access key restricted to
   that bucket. Do not use public object access for employee documents.
3. **Resend**: verify the sending domain and create an API key with only the
   permissions needed for sending.
4. **Stripe**: create live products and prices matching the published price
   book. Configure the webhook endpoint after the production domain is known.

## 2. Vercel Production variables

Add these to the **Production** environment only. Keep Preview on separate
test services and test Stripe keys.

```text
NODE_ENV=production
APP_URL=https://<final-production-domain>
DATABASE_URL=postgresql://<neon-pooled-connection>
DIRECT_DATABASE_URL=postgresql://<neon-direct-connection>
AUTH_SECRET=<random-secret-at-least-32-characters>
MFA_ENCRYPTION_KEY=<base64-encoded-32-byte-key>
```

Generate the two secret values locally:

```bash
openssl rand -base64 32
openssl rand -base64 32
```

Never commit these values or paste them into chat.

### Email

```text
RESEND_API_KEY=re_...
RESEND_FROM_EMAIL=VinceAI Workforce <verified-address@your-domain>
```

### Stripe

```text
STRIPE_SECRET_KEY=sk_live_...
STRIPE_PUBLISHABLE_KEY=pk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

Add the `STRIPE_PRICE_*` values from the live Stripe account for every plan
that is enabled in the application. Each value must be a Stripe `price_...`
identifier, not a product identifier.

### Documents

```text
R2_ACCOUNT_ID=...
R2_ACCESS_KEY_ID=...
R2_SECRET_ACCESS_KEY=...
R2_BUCKET=<private-production-bucket>
```

### Seller details

```text
SELLER_VAT_REGISTERED=false
SELLER_VAT_NUMBER=
SELLER_LEGAL_NAME=Vince AI Ltd
SELLER_ADDRESS=<registered-business-address>
```

Set `SELLER_VAT_REGISTERED=true` only after the valid VAT number is available.

## 3. Database migration

Pull Production variables into a local file without committing it:

```bash
vercel env pull .env.production.local --environment=production
pnpm db:deploy
rm .env.production.local
```

Check the target database before running the migration. Apply the database
hardening SQL with the direct connection when the production database is ready:

```bash
psql "$DIRECT_DATABASE_URL" -f packages/db/prisma/sql/hardening.sql
```

## 4. Stripe webhook

Create a Stripe webhook pointing to:

```text
https://<final-production-domain>/api/webhooks/stripe
```

Store the signing secret as `STRIPE_WEBHOOK_SECRET` in Vercel Production.
Do not use a test webhook secret with live Stripe keys.

## 5. Deployment gates

Before promoting Production, verify:

- Vercel Production contains all core variables.
- `APP_URL` is the final HTTPS domain with no trailing slash.
- Neon migrations and database hardening have completed.
- MFA encryption key is stable and will not be rotated casually.
- Resend sender identity is verified.
- Stripe live keys and live price identifiers are configured.
- Stripe webhook delivery succeeds.
- R2 bucket access is private and restricted.
- `/api/health` reports database-backed health, not `public-demo`.
- A test account can register, sign in, enrol MFA and recover a password.
- No test credentials, real personal identifiers or database URLs are in Git.

Production now fails closed when `NODE_ENV=production` and the database is
missing. The database-free sample workspace is limited to non-production
deployments.
