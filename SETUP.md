# Setup

## 1. Prerequisites

- Node 22+, pnpm 9+
- PostgreSQL 16 (local, or a Neon branch)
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

## 3. Database

```bash
pnpm db:generate
pnpm db:migrate
```

Then apply the hardening SQL. **This is not optional** — it makes the audit
log insert-only, makes right-to-work checks and immigration documents
append-only, and enables Row Level Security:

```bash
psql "$DATABASE_URL" -f packages/db/prisma/sql/hardening.sql
```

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
