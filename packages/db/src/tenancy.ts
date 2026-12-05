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

const activeTenantTx = new AsyncLocalStorage<Prisma.TransactionClient>();
const activeSystemTx = new AsyncLocalStorage<Prisma.TransactionClient>();

export async function applyTenantSessionVars(
  tx: Prisma.TransactionClient,
  ctx: Pick<TenantContext, "organisationId" | "employerIds" | "userId">
): Promise<void> {
  const employerScope = ctx.employerIds.join(",");
  await tx.$executeRaw`
    SELECT
      set_config('app.organisation_id', ${ctx.organisationId}, true),
      set_config('app.employer_ids', ${employerScope}, true),
      set_config('app.user_id', ${ctx.userId}, true)
  `;
}

export async function withTenantContext<T>(
  ctx: TenantContext,
  fn: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  const current = activeTenantTx.getStore();
  if (current) {
    await applyTenantSessionVars(current, ctx);
    return fn(current);
  }
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await applyTenantSessionVars(tx, ctx);
    return activeTenantTx.run(tx, () => fn(tx));
  });
}

export async function withSystemContext<T>(
  mode: "auth_lookup" | "billing_webhook" | "cron_job",
  fn: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  const current = activeSystemTx.getStore();
  if (current) {
    await current.$executeRaw`SELECT set_config(${`app.${mode}`}, 'true', true)`;
    return fn(current);
  }
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await tx.$executeRaw`SELECT set_config(${`app.${mode}`}, 'true', true)`;
    return activeSystemTx.run(tx, () => fn(tx));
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
  return activeTenantTx.getStore() ?? activeSystemTx.getStore();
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

          const existingTx = activeTenantTx.getStore();
          if (existingTx) {
            return executeOnTx(existingTx);
          }

          return withTenantContext(ctx, executeOnTx);
        }
      }
    }
  }) as unknown as PrismaClient;
}
