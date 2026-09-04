# Migrations

Generate the initial migration against a real Postgres instance:

```bash
pnpm --filter @vw/db exec prisma migrate dev --name init
```

Then apply the hardening migration below, which Prisma cannot express in the
schema language. **Both are required before any real data is stored.**

## Hardening (`prisma/sql/hardening.sql`)

1. Audit events become insert-only — `REVOKE UPDATE, DELETE`.
2. Row Level Security on every tenant table, as defence in depth behind the
   repository layer.
3. Immigration documents and right-to-work checks become append-only.

Run it as part of `prisma migrate deploy` by copying it into a migration
directory, or apply it separately in CI. It is not optional.
