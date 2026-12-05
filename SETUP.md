# Setup

## 1. Prerequisites

- Node 24+ (`24.11.0`, matching `.node-version`), pnpm 9+
- PostgreSQL 16/17 (local PostgreSQL 16 or Supabase PostgreSQL 17)
- A Stripe account with **UK Bacs Direct Debit enabled** (request it in the
  Stripe dashboard under Settings → Payment methods; approval takes a day or
  two, so do this first)
- Stripe CLI, for webhooks in development

## 2. Install and configure

```bash
pnpm install
cp .env.example .env
```

Fill in:

```bash
DATABASE_URL=...            # Postgres connection string
AUTH_SECRET=$(openssl rand -base64 32)
STRIPE_SECRET_KEY=sk_test_...
STRIPE_PUBLISHABLE_KEY=pk_test_...
```

## 3. Database (Supabase / PostgreSQL)

For **Supabase** (`project_ref=fttzrpdflrgkgufzwzkb`), configure both connection strings in `.env`:

- `DATABASE_URL`: Supavisor **Transaction Pooler** (port `6543`, `?pgbouncer=true&connection_limit=1&sslmode=require`)
- `DIRECT_DATABASE_URL`: Supavisor **Session / Direct** connection (port `5432`, `?sslmode=require`) — required for Prisma migrations

```bash
pnpm db:generate
pnpm db:deploy
```

Then verify or re-apply the hardening SQL (makes audit logs insert-only, right-to-work & immigration documents append-only, enables RLS on all 24 tables, and revokes Supabase `anon`/`authenticated` Data API privileges):

```bash
pnpm db:harden
```

To use the **Supabase MCP server** in Antigravity (`~/.gemini/antigravity/mcp_config.json`), restart Antigravity and complete the browser OAuth prompt.

## 4. Stripe

Create the products and prices from the price book:

```bash
STRIPE_SECRET_KEY=sk_test_... pnpm tsx scripts/stripe-bootstrap.ts
```

Paste the printed price ids into `.env`.

**Never create a price by hand in the Stripe dashboard.** The price book in
`packages/billing/src/plans.ts` is the source of truth; a hand-made price
drifts from what the application charges, and the customer sees the
difference before you do.

### Webhooks in development

```bash
pnpm stripe:listen
```

Copy the printed `whsec_...` into `STRIPE_WEBHOOK_SECRET`.

### Bacs Direct Debit

Bacs behaves differently from cards, and the differences are load-bearing:

| | Card | Bacs Direct Debit |
|---|---|---|
| Mandate setup | Instant | Several working days |
| Cost | ~1.5% + 20p, uncapped | ~1% capped at £4 |
| Expiry | Cards expire, causing involuntary churn | Mandates do not expire |
| Failure mode | Usually transient — retry works | Usually structural — retrying the same mandate fails identically |

The dunning sequences in `packages/billing/src/dunning.ts` reflect this: a
card failure is retried, a Bacs failure asks for a new mandate immediately.
Treating a cancelled mandate like a soft card decline wastes a week of the
customer's grace period.

The Direct Debit Guarantee requires advance notice before collection.
Stripe handles the mandate wording at checkout; the notice period is in
`packages/rules/src/data/billing/2026-09.json` and **must be confirmed
against current Bacs scheme rules before going live.**

## 5. VAT

Set your actual position:

```bash
SELLER_VAT_REGISTERED=false      # or true
SELLER_VAT_NUMBER=GB123456789    # required when the above is true
```

The app refuses to start if `SELLER_VAT_REGISTERED=true` without a number —
issuing a document that looks like a VAT invoice without a registration
number is an offence, so this is a hard failure rather than a warning.

While not registered, no VAT is charged and invoices carry **no VAT wording
at all**. When you register, flip the flag; every price, invoice and receipt
is already VAT-aware.

**Reverse charge** applies only to a non-UK business with a **verified** VAT
number. Structural validation (`isStructurallyValidUkVatNumber`) proves the
number is well-formed; it does **not** prove it belongs to the customer.
Wire HMRC's VAT number checking API before relying on reverse charge in
production — being wrong here means we owe the VAT.

## 6. Run

```bash
pnpm dev          # http://localhost:3000
pnpm test         # 93 tests
pnpm typecheck
```

## 7. Before real customer data

These are blocking, and several are carried over from the earlier audit:

- [ ] ICO registration for Vince AI Ltd
- [ ] IP assignment of this codebase from Shahul personally to the company
- [ ] DPIA covering immigration status data (classified Critical)
- [ ] Independent penetration test
- [ ] Professional indemnity insurance sized for compliance-software exposure
- [ ] **Immigration adviser sign-off on the duty matrix** in
      `packages/rules/src/data/immigration/` — every `note` field marked
      *CONFIRM* must be resolved
- [ ] Solicitor review of the "not legal advice" boundaries and UI copy
- [ ] Confirm whether any part of the product engages OISC regulation
- [ ] Bacs scheme rules confirmed with Stripe or the sponsoring bank
