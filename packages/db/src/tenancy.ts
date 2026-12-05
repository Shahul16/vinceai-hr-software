import { AsyncLocalStorage } from "node:async_hooks";
import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "./index";

/**
 * TENANT SCOPING & DATABASE RLS CONTEXT.
 *
 * Every query goes through here. Two principles apply together:
 *  1. Out-of-scope resources return NOT FOUND (404), never FORBIDDEN (403), so
 *     guessing an id never confirms another organisation's records exist.
 *  2. Every tenant-scoped database query runs inside a transaction with
 *     transaction-local PostgreSQL GUCs (`set_config(..., true)`), preventing
 *     tenant leakage across pooled connections (Supavisor / PgBouncer) while
 *     enforcing Row Level Security policies in depth.
 */

export interface TenantContext {
  userId: string;
  organisationId: string;
  /** Employers this user may touch. Empty = every employer in the org. */
  employerIds: string[];
  role: string;
}

export class NotFoundError extends Error {
  constructor(what: string) {
    super(`${what} not found`);
    this.name = "NotFoundError";
  }
}

export class InvalidTenantContextError extends Error {
  constructor(detail: string) {
    super(`Invalid tenant context: ${detail}`);
    this.name = "InvalidTenantContextError";
  }
}

export class TenantContextConflictError extends Error {
  constructor(detail: string) {
    super(`Tenant context conflict: ${detail}`);
    this.name = "TenantContextConflictError";
  }
}

const VALID_ID_RE = /^[A-Za-z0-9_-]{1,128}$/;

function validateContextIdentifier(label: string, value: string): string {
  const trimmed = value.trim();
  if (!trimmed || trimmed !== value || !VALID_ID_RE.test(trimmed)) {
    throw new InvalidTenantContextError(`${label} contains disallowed characters or is empty`);
  }
  return trimmed;
}

function sameTenantScope(a: TenantContext, b: TenantContext): boolean {
  if (a.organisationId !== b.organisationId || a.userId !== b.userId) return false;
  if (a.employerIds.length !== b.employerIds.length) return false;
  return a.employerIds.every((id, index) => id === b.employerIds[index]);
}

const activeTenantTx = new AsyncLocalStorage<{
  tx: Prisma.TransactionClient;
  ctx: TenantContext;
}>();
const activeSystemTx = new AsyncLocalStorage<{
  tx: Prisma.TransactionClient;
  mode: "auth_lookup" | "billing_webhook" | "cron_job";
}>();

const ALLOWED_SYSTEM_MODES = new Set(["auth_lookup", "billing_webhook", "cron_job"]);

export async function applyTenantSessionVars(
  tx: Prisma.TransactionClient,
  ctx: Pick<TenantContext, "organisationId" | "employerIds" | "userId">
): Promise<void> {
  const organisationId = validateContextIdentifier("organisationId", ctx.organisationId);
  const userId = validateContextIdentifier("userId", ctx.userId);
  const employerScope = ctx.employerIds
    .map((id) => validateContextIdentifier("employerId", id))
    .join(",");

  await tx.$executeRaw`
    SELECT
      set_config('app.organisation_id', ${organisationId}, true),
      set_config('app.employer_ids', ${employerScope}, true),
      set_config('app.user_id', ${userId}, true),
      set_config('app.auth_lookup', 'false', true),
      set_config('app.billing_webhook', 'false', true),
      set_config('app.cron_job', 'false', true),
      set_config('app.retention_purge', '', true)
  `;
}

export async function withTenantContext<T>(
  ctx: TenantContext,
  fn: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  const current = activeTenantTx.getStore();
  if (current) {
    if (!sameTenantScope(current.ctx, ctx)) {
      throw new TenantContextConflictError(
        "Refusing to switch tenant identity or employer scope inside an active tenant transaction"
      );
    }
    return fn(current.tx);
  }
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await applyTenantSessionVars(tx, ctx);
    return activeTenantTx.run({ tx, ctx }, () => fn(tx));
  });
}

export async function withSystemContext<T>(
  mode: "auth_lookup" | "billing_webhook" | "cron_job",
  fn: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  if (!ALLOWED_SYSTEM_MODES.has(mode)) {
    throw new InvalidTenantContextError(`Unsupported system mode: ${mode}`);
  }
  if (activeTenantTx.getStore()) {
    throw new TenantContextConflictError(
      `Cannot activate privileged system context (${mode}) inside a tenant transaction`
    );
  }
  const current = activeSystemTx.getStore();
  if (current) {
    if (current.mode !== mode) {
      throw new TenantContextConflictError(
        `Cannot nest privileged system mode (${mode}) inside active (${current.mode})`
      );
    }
    return fn(current.tx);
  }
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await tx.$executeRaw`
      SELECT
        set_config('app.organisation_id', '', true),
        set_config('app.employer_ids', '', true),
        set_config('app.user_id', '', true),
        set_config('app.auth_lookup', ${mode === "auth_lookup" ? "true" : "false"}, true),
        set_config('app.billing_webhook', ${mode === "billing_webhook" ? "true" : "false"}, true),
        set_config('app.cron_job', ${mode === "cron_job" ? "true" : "false"}, true),
        set_config('app.retention_purge', '', true)
    `;
    return activeSystemTx.run({ tx, mode }, () => fn(tx));
  });
}

export const withAuthContext = <T>(fn: (tx: Prisma.TransactionClient) => Promise<T>) =>
  withSystemContext("auth_lookup", fn);

export const withBillingWebhookContext = <T>(fn: (tx: Prisma.TransactionClient) => Promise<T>) =>
  withSystemContext("billing_webhook", fn);

export const withCronContext = <T>(fn: (tx: Prisma.TransactionClient) => Promise<T>) =>
  withSystemContext("cron_job", fn);

export async function withRetentionPurgeContext<T>(
  ctx: TenantContext,
  fn: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  return withTenantContext(ctx, async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.retention_purge', 'authorized', true)`;
    return fn(tx);
  });
}

export function currentActiveTx(): Prisma.TransactionClient | undefined {
  return activeTenantTx.getStore()?.tx ?? activeSystemTx.getStore()?.tx;
}

export function scopedEmployerFilter(ctx: TenantContext) {
  return ctx.employerIds.length > 0
    ? { organisationId: ctx.organisationId, id: { in: ctx.employerIds } }
    : { organisationId: ctx.organisationId };
}

export async function assertEmployerInScope(ctx: TenantContext, employerId: string): Promise<void> {
  const found = await tenantClient(ctx).employer.findFirst({
    where: { id: employerId, ...scopedEmployerFilter(ctx) },
    select: { id: true }
  });
  if (!found) throw new NotFoundError("Employer");
}

export async function assertEmployeeInScope(ctx: TenantContext, employeeId: string): Promise<string> {
  const found = await tenantClient(ctx).employee.findFirst({
    where: { id: employeeId, deletedAt: null, employer: scopedEmployerFilter(ctx) },
    select: { id: true, employerId: true }
  });
  if (!found) throw new NotFoundError("Employee");
  return found.employerId;
}

/**
 * Returns a tenant-scoped Prisma client extension that guarantees every model
 * operation executes inside a transaction with transaction-local Postgres RLS
 * settings (`app.organisation_id`, `app.employer_ids`, `app.user_id`).
 */
export function tenantClient(ctx: TenantContext): PrismaClient {
  return prisma.$extends({
    query: {
      $allModels: {
        async $allOperations({ model, operation, args }) {
          const delegateKey = model.charAt(0).toLowerCase() + model.slice(1);
          const executeOnTx = (tx: Prisma.TransactionClient) => {
            const delegate = (tx as unknown as Record<string, Record<string, (a: unknown) => Promise<unknown>>>)[delegateKey];
            if (!delegate || typeof delegate[operation] !== "function") {
              throw new Error(`Unsupported tenant delegate operation: ${model}.${operation}`);
            }
            return delegate[operation](args);
          };

          const existing = activeTenantTx.getStore();
          if (existing) {
            if (!sameTenantScope(existing.ctx, ctx)) {
              throw new TenantContextConflictError(
                "Refusing to run tenantClient for a different tenant inside an active transaction"
              );
            }
            return executeOnTx(existing.tx);
          }

          return withTenantContext(ctx, executeOnTx);
        }
      }
    }
  }) as unknown as PrismaClient;
}
