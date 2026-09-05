# Vince Workforce

UK workforce compliance platform. **One employee record, three regulators.**

An employer with sponsored workers answers to **HMRC** for pay, the **Home
Office** for immigration, and **employment law** for everything else. Today
they buy three products that do not talk to each other, and the compliance
failures happen in the gaps between them.

```
A salary change is entered once
   ├─> HR:       contract variation, statement update
   ├─> Sponsor:  differs from the CoS → UKVI report, 10 working days
   └─> Payroll:  gross pay, NMW check, pension recalculation   (Phase 2)
```

That cross-module detection **is the product**. It is why this is one
platform and not three, and it is the reason `packages/core` (the shared
record) and `packages/obligations` (the rules engine) must never be
compromised for convenience.

---

## Status

| Area | State |
|---|---|
| `@vw/workdays` — working-day arithmetic, real GOV.UK bank holidays | ✅ Complete, 27 tests |
| `@vw/rules` — versioned statutory data with mandatory provenance | ✅ Complete, 7 tests |
| `@vw/core` — the shared employee record | ✅ Complete |
| `@vw/obligations` — the cross-module engine | ✅ Complete, 23 tests |
| `@vw/billing` — Stripe, Bacs Direct Debit, VAT, metering, dunning | ✅ Complete, 36 tests |
| `@vw/auth` — argon2id, TOTP MFA, recovery codes, sessions, throttling | ✅ Complete, 19 tests |
| `@vw/db` — Prisma schema, tenancy, audit, hardening SQL | ✅ Schema complete; repositories partial |
| `apps/web` — pricing, billing, Stripe webhooks, salary API | 🟡 Working slice |
| Auth (VW-007) — login, logout, MFA enrolment, server-side sessions | ✅ Wired; `x-demo-user-id` removed |
| Sponsor screens — workers list, duties, discharge, right to work | 🟡 Workers + duties shipped; evidence packs outstanding (VW-049) |
| RegWatch pipeline | 🔴 Tickets VW-023 → VW-031 |
| Payroll (`@vw/engine`, `@vw/rti`) | 🔴 Phase 2, sprint 13+ |

**127 tests passing.** Run `pnpm test`.

## Quick start

```bash
pnpm install
cp .env.example .env            # fill in DATABASE_URL, AUTH_SECRET, Stripe keys
pnpm db:migrate                 # then apply packages/db/prisma/sql/hardening.sql
STRIPE_SECRET_KEY=sk_test_... pnpm tsx scripts/stripe-bootstrap.ts
pnpm dev
```

See [SETUP.md](SETUP.md) for the full walkthrough, including Bacs Direct
Debit and the VAT configuration.

## The rules that are enforced, not just documented

CI fails the build on each of these. They exist because each one prevents a
specific failure, and every one of them is easy to breach under deadline.

1. **No statutory value from memory.** Rates, thresholds, deadlines,
   retention periods and penalties live in `packages/rules/src/data/**`,
   each carrying a `sourceUrl`, `verifiedOn` and `verifiedBy`. A value
   without provenance fails schema validation at load, so the build breaks
   rather than the customer's compliance.
2. **All money is integer pence.** No float in the money path.
3. **Engine packages are pure.** No DB, no network, no `new Date()`.
   Deterministic, so a decision made today is reproducible in six years.
4. **No local-disk writes.** Everything goes to object storage.
5. **Modules never import each other.** Cross-module effects go through
   `@vw/obligations`.
6. **No "HMRC recognised" claim** until the GOV.UK listing is live.
7. **No copy implying we submit to the Home Office.** There is no SMS API.
   We prepare, remind and evidence — that is the honest promise. (Negated
   forms are allowed: stating the boundary plainly is required, not banned.)
8. **No route may trust a client-supplied user header.** All authorisation
   goes through `currentContext()`, which resolves a server-side session and
   enforces MFA for privileged roles.

## Billing

- **Stripe, cards + Bacs Direct Debit.** Cards for instant self-serve
  activation; Bacs for the recurring charge, because it is materially
  cheaper on larger accounts and does not expire — card expiry is a leading
  cause of involuntary churn in UK SaaS.
- **Prices ex-VAT** (UK B2B convention), 20% added at checkout, reverse
  charge for verified non-UK businesses.
- **Billed on units active in the period, never peak headcount.** This is a
  commercial promise, so it is enforced in `packages/billing/src/metering.ts`
  and tested — not left to marketing.
- **Unlimited admin users on every tier.** We price the unit of risk, not
  the seat.
- **Dunning never removes read access.** A customer locked out of their
  compliance records mid-audit does not come back, and their Home Office
  deadlines do not pause because a card expired.

## Layout

```
apps/web              Next.js 15, App Router
packages/core       ★ the shared employee record
packages/obligations★ pure cross-module rules engine
packages/workdays     working-day arithmetic, four-nation bank holidays
packages/rules      ★ versioned statutory data + loader
packages/billing      Stripe, VAT, metering, dunning
packages/db           Prisma schema, tenancy, audit, hardening SQL
scripts/              stripe-bootstrap.ts
```

Dependency rules (CI-enforced):
```
core, workdays, rules  → nothing
obligations            → core, rules, workdays        [PURE]
billing                → core, rules, workdays
db                     → core
web                    → everything
```

## For Cursor

Read [CLAUDE.md](CLAUDE.md) before your first edit, then the ticket you are
working. The backlog is `VW-001` → `VW-062` for Phase 1, then `VP-006` →
`VP-075` for Phase 2 payroll.

## Verification status — what was actually run

Honest accounting, so nobody assumes more was checked than was:

| Check | Result |
|---|---|
| `pnpm test` — 127 tests across workdays, rules, obligations, billing, auth | ✅ Passing |
| `tsc --noEmit` on workdays, rules, core, obligations, billing, auth | ✅ Clean, `strict` + `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes` |
| All eight CI architectural rules, run against this code | ✅ Passing |
| Prisma schema — structure, relations, integer-pence money columns | ✅ Verified structurally (21 models, 16 enums, 22 relations, 0 non-integer money columns) |
| `prisma validate` / `prisma generate` | ⚠️ **Not run** — the build sandbox blocks Prisma's engine download. Run `pnpm db:generate` locally as the first thing you do; expect small fixes. |
| `apps/web` typecheck and build | ⚠️ **Not run** — needs the generated Prisma client. Same first step. |
| Stripe calls against a real account | ⚠️ **Not run** — no live credentials here. `scripts/stripe-bootstrap.ts` is written against the SDK types but has never touched a Stripe account. |

The engine, rules and billing logic are tested and typechecked. The database
and Stripe layers are written but unexercised — treat the first local run as
a shakedown, not a formality.
