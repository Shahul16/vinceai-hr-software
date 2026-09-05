# Vince Workforce — Agent Operating Instructions

You are building **Vince Workforce**, a UK workforce compliance platform for Vince AI Ltd, with three modules over one shared employee record:

| Module | What it does | Phase |
|---|---|---|
| **Vince Sponsor** | UKVI sponsor licence compliance — records, right to work, reporting duties, audit packs | **1 — build first** |
| **Vince People** | HR and employment law — contracts, absence, holiday, policies, cases | **1 — build first** |
| **RegWatch** | Monitors GOV.UK, detects rule changes, drafts updates for human approval | **1 — build first** |
| **Vince Payroll** | PAYE, NI, RTI to HMRC | 2 — do not write this code before Sprint 13 |

Read this file fully before your first edit. Before touching a module, read its spec: `docs/15` (Sponsor), `docs/16` (People), `docs/17` (RegWatch), `docs/10` and `docs/11` (Payroll).

---

## The one rule that matters most

> **You may not invent, recall, or infer any statutory value.** That means: any UK tax rate, threshold, band, percentage, NI category letter or statutory payment amount; **any reporting deadline, retention period, civil penalty amount or sponsor duty**; any employment law date or entitlement.
>
> Every such value comes from `packages/rules/data/<domain>/<version>.json`, populated by a **human** from a GOV.UK or legislation.gov.uk source, carrying a `source_url` and `verified_on`.
>
> If you need a value that is not in the rules files, **stop and ask.** Do not write a plausible number.

Why this is absolute, in this product specifically:
- A wrong **pay** figure costs a real person real money.
- A wrong **reporting deadline** can cost a customer their sponsor licence — which curtails every one of their sponsored workers' visas to 60 days.
- A wrong **retention period** is itself a data protection breach.

If a value is marked `NEEDS_VERIFICATION`, treat it as absent: fail loudly at build time, never calculate with it.

## The idea you must not break

**One employee record serves three regulators.** A fact is entered once, and every obligation it creates appears automatically:

```
A salary change is entered once
   ├─> HR: contract variation, statement update
   ├─> Sponsor: differs from the CoS → UKVI report, 10 working days
   └─> Payroll (Phase 2): gross pay, NMW check, pension recalculation
```

That cross-module detection **is the product**. It is why this is one platform and not three. Any change that gives a module its own copy of an employee destroys it silently. Do not do it; CI will stop you, but understand why.

Read, in order:
1. `docs/00-vision-and-strategy.md` — why this exists
2. `docs/07-system-architecture.md` §8–11 — module structure and the dependency rules
3. `docs/04-product-requirements-prd.md` + its v2.0 addendum — what to build
4. `docs/08-data-model.md` + its v2.0 addendum — the schema
5. The spec for the module you are working in: `docs/15`, `docs/16`, `docs/17`, or `docs/10`/`docs/11`
6. `docs/18-design-system.md` — **the Vince AI visual system; do not invent styling**
7. `docs/13-testing-and-qa-strategy.md` — what "done" means

## Stack

Next.js 15 (App Router) · React 19 · TypeScript strict · PostgreSQL 16 (Neon) · Prisma · Tailwind + shadcn/ui · Zod · Inngest · Cloudflare R2 · Auth.js v5 · Vitest · Playwright · pnpm workspaces.

## Repository layout

```
apps/web              Next.js application
apps/worker           Background jobs
packages/core       ★ THE SHARED EMPLOYEE RECORD — owned here, never duplicated
packages/obligations★ PURE cross-module rules engine (change → duty)
packages/sponsor      UKVI compliance domain
packages/people       HR & employment law domain
packages/engine     ★ PURE payroll calculation — Phase 2
packages/rti          HMRC submissions — Phase 2
packages/regwatch   ★ GOV.UK monitoring — the ONLY package that fetches externally
packages/rules      ★ Versioned, effective-dated statutory data (all domains)
packages/workdays     Working-day arithmetic, four-nation bank holidays
packages/db           Prisma, migrations, tenant-scoped repositories
packages/documents    PDF generation, evidence packs
packages/contracts    Zod schemas → OpenAPI
packages/ui           shadcn components on the Vince AI design tokens
tools/hmrc-testdata   HMRC published test cases
tools/regwatch-fixtures Recorded GOV.UK responses for deterministic tests
```

**Dependency rules, enforced in CI:**
```
core, workdays, rules  → nothing
obligations            → core, rules, workdays        [PURE]
engine                 → rules                        [PURE]
sponsor, people        → core, obligations, rules, workdays, db
regwatch               → rules, db                    [may fetch externally]
```
`sponsor` may not import `people`. Neither may import `engine`. All cross-module effects go through `obligations`.

## Hard architectural constraints

These are enforced by CI. Do not attempt to work around them.

1. **`packages/engine` and `packages/obligations` are pure.** No database, no `fetch`, no `fs`, no `Date.now()`, no `new Date()` without an argument, no randomness. Every date is an explicit input. `regwatch` is the only package permitted to make outbound network calls.
2. **All money is integer pence.** Fields and variables end in `Pence`. No `float`, no `Number.prototype.toFixed` arithmetic, no `Math.round` in the money path — use the named rounding helpers (`roundDownToPenny`, `roundDownToPound`, `roundHalfDownToPenny`).
3. **Never write to local disk.** All generated files go to Cloudflare R2. This is a lesson already paid for on another VinceAI service.
4. **Every query is tenant-scoped.** Go through the repository layer. A resource outside the caller's scope returns `404`, never `403`.
5. **Approved pay runs are immutable.** Corrections create a new pay run that references the original. There is no edit path.
6. **Pay runs pin `rates_version` and `engine_version`.** A pay run recalculated in five years must produce a byte-identical result.
7. **No `console.log`.** Use the structured logger, which scrubs by allowlist.
8. **Never log, return, or render** a NINO, bank detail, Government Gateway credential, passport number, visa number, or share code.
9. **Deadlines are working days**, computed by `packages/workdays` with the correct nation's bank holidays. Never naive date arithmetic.
10. **Immigration documents and right-to-work checks are append-only.** Superseding is the only operation. There is no delete path.
11. **RegWatch never activates a change without a recorded human approval** — two approvers for anything calculation-affecting. A source that fails to respond raises an alert; it is never treated as "no change".
12. **Style from the Doc 18 tokens.** The palette is monochrome; chromatic colour signals compliance state only, never decoration, and never alone — always with an icon and a word.

## How to work

- **Read before writing.** Find the existing pattern in the codebase and follow it. Do not introduce a second way of doing something that already has one.
- **One ticket at a time.** Tickets are in `cursor/BACKLOG.md` with IDs. Reference the ID in the branch name and commit.
- **Write the test first for anything in the engine.** For everything else, write the test in the same commit.
- **Small commits.** A reviewable diff is under ~400 lines.
- **When the spec is ambiguous, ask.** Do not choose and proceed silently on anything statutory. On UI and naming decisions, choose sensibly and note the choice in the PR.
- **When you touch calculation behaviour**, say so explicitly at the top of your PR description, and list which golden-master cases changed and why.

## Commit format

```
<type>(<scope>): <subject>

<body — why, not what>

Ticket: VP-123
```
Types: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `perf`, `sec`.
Scopes: `engine`, `rates`, `rti`, `db`, `web`, `worker`, `documents`, `contracts`, `ui`, `ci`.

## Definition of Done

A ticket is done when every box in `cursor/DEFINITION-OF-DONE.md` is ticked. Do not mark a ticket complete with a failing test, a skipped test, or a `// TODO` in the money path.

## What you must never do

- Never write a tax rate, threshold, NI category letter, reporting deadline, retention period or penalty amount from your own knowledge.
- Never disable, skip or `.only` a test to make a build pass.
- Never commit a secret, an `.env` file, or a real NINO/bank detail in a fixture.
- Never point a non-production build at the live HMRC endpoint.
- Never add "HMRC recognised" to any user-facing copy until the CEO confirms the GOV.UK listing is live.
- **Never write copy implying we submit to the Home Office.** There is no SMS API. We prepare, remind and evidence. Say "prepared and tracked", never "submitted".
- **Never write copy that gives legal or immigration advice**, assesses whether someone has the right to work, or judges whether a dismissal was fair. Surface the duty, cite the source, flag judgement calls for advice.
- **Never claim guaranteed compliance.**
- Never give a module its own copy of the employee record.
- Never add a dependency without noting why in the PR.
- Never mutate an approved pay run or an audit event.
