import { pence, type Pence } from "@vw/core";
import { withBillingWebhookContext, withCronContext, type Prisma } from "@vw/db";
import {
  accessLevel, buildDraftInvoice, calculateUsage, calculateVat, classifyCustomer,
  currentStep, getPlan, planList, reportUsage, type BillableUnit, type PlanKey
} from "@vw/billing";
import { assertIsoDate, type IsoDate } from "@vw/workdays";
import { env, sellerIsVatRegistered } from "./env";
import { logEvent } from "./logger";

const iso = (d: Date): IsoDate => assertIsoDate(d.toISOString().slice(0, 10));

/**
 * Collect the units this organisation is billed for.
 * Sponsor plans count SPONSORED WORKERS; People and Payroll count ACTIVE EMPLOYEES.
 */
export async function collectBillableUnits(
  organisationId: string,
  tx?: Prisma.TransactionClient
): Promise<BillableUnit[]> {
  const run = async (client: Prisma.TransactionClient) => {
    const employees = await client.employee.findMany({
      where: { employer: { organisationId }, deletedAt: null },
      select: {
        id: true, employmentStartDate: true, leavingDate: true,
        sponsoredWorker: { select: { permissionGrantedOn: true, permissionExpiresOn: true } }
      }
    });

    const units: BillableUnit[] = [];
    for (const e of employees) {
      units.push({
        id: e.id,
        activeFrom: iso(e.employmentStartDate),
        activeTo: e.leavingDate ? iso(e.leavingDate) : null,
        unit: "active_employee"
      });
      if (e.sponsoredWorker) {
        units.push({
          id: e.id,
          activeFrom: iso(e.sponsoredWorker.permissionGrantedOn),
          activeTo: e.leavingDate ? iso(e.leavingDate) : iso(e.sponsoredWorker.permissionExpiresOn),
          unit: "sponsored_worker"
        });
      }
    }
    return units;
  };

  if (tx) return run(tx);
  return withCronContext(run);
}

/** The bill as it stands right now — shown in-app before it is charged. */
export async function previewInvoice(organisationId: string) {
  return withCronContext(async (tx) => {
    const sub = await tx.subscription.findFirst({
      where: { organisationId, status: { in: ["active", "trialing", "past_due"] } }
    });
    if (!sub) return null;

    const org = await tx.organisation.findUniqueOrThrow({ where: { id: organisationId } });
    const units = await collectBillableUnits(organisationId, tx);

    const draft = buildDraftInvoice(
      sub.planKey as PlanKey,
      units,
      { periodStart: iso(sub.currentPeriodStart), periodEnd: iso(sub.currentPeriodEnd) },
      planList()
    );

    const taxStatus = classifyCustomer({
      countryCode: org.countryCode,
      isBusiness: org.isBusiness,
      vatNumber: org.vatNumber,
      vatNumberVerified: org.vatNumberVerified
    });

    const vat = calculateVat(draft.netPence, taxStatus, iso(new Date()), sellerIsVatRegistered());

    return { subscription: sub, draft, vat, taxStatus, plan: getPlan(sub.planKey as PlanKey) };
  });
}

/** Report usage to Stripe at period end. Idempotent by construction. */
export async function reportPeriodUsage(
  subscriptionId: string,
  deps?: { reportUsageFn?: typeof reportUsage }
) {
  return withBillingWebhookContext(async (tx) => {
    const sub = await tx.subscription.findUniqueOrThrow({ where: { id: subscriptionId } });
    const plan = getPlan(sub.planKey as PlanKey);
    const units = await collectBillableUnits(sub.organisationId, tx);
    const periodStart = iso(sub.currentPeriodStart);
    const periodEnd = iso(sub.currentPeriodEnd);
    const idempotencyKey = `usage_${sub.id}_${periodStart}_${plan.meteredUnit}`;

    const existing = await tx.usageRecord.findUnique({ where: { idempotencyKey } });
    if (existing?.reportedToStripeAt) return existing;

    if (!sub.stripeMeteredItemId) {
      if (plan.perUnitPence > 0) {
        const usage = calculateUsage(units, { periodStart, periodEnd }, plan.meteredUnit);
        await tx.usageRecord.upsert({
          where: { idempotencyKey },
          create: {
            subscriptionId: sub.id,
            periodStart: sub.currentPeriodStart,
            periodEnd: sub.currentPeriodEnd,
            unit: usage.unit,
            billableUnits: usage.billableUnits,
            peakInPeriod: usage.peakInPeriod,
            everActiveInPeriod: usage.everActiveInPeriod,
            unitIds: usage.ids,
            idempotencyKey,
            reportedToStripeAt: null
          },
          update: {
            billableUnits: usage.billableUnits,
            peakInPeriod: usage.peakInPeriod,
            everActiveInPeriod: usage.everActiveInPeriod,
            unitIds: usage.ids
          }
        });
        logEvent("error", "billing.metered_item_missing", {
          subscriptionId: sub.id,
          organisationId: sub.organisationId,
          planKey: sub.planKey
        });
      }
      return null;
    }

    const reporter = deps?.reportUsageFn ?? reportUsage;
    const usage = await reporter({
      subscriptionItemId: sub.stripeMeteredItemId,
      planKey: sub.planKey as PlanKey,
      units,
      periodStart,
      periodEnd,
      idempotencyKey
    });

    return tx.usageRecord.upsert({
      where: { idempotencyKey },
      create: {
        subscriptionId: sub.id, periodStart: sub.currentPeriodStart, periodEnd: sub.currentPeriodEnd,
        unit: usage.unit, billableUnits: usage.billableUnits,
        peakInPeriod: usage.peakInPeriod, everActiveInPeriod: usage.everActiveInPeriod,
        unitIds: usage.ids, idempotencyKey, reportedToStripeAt: new Date()
      },
      update: {
        billableUnits: usage.billableUnits,
        peakInPeriod: usage.peakInPeriod,
        everActiveInPeriod: usage.everActiveInPeriod,
        unitIds: usage.ids,
        reportedToStripeAt: new Date()
      }
    });
  });
}

export interface BillingReconciliationReport {
  checkedSubscriptions: number;
  missingMeteredItemSubscriptionIds: string[];
  unreportedUsageRecordIds: string[];
}

/** Reconcile subscription metering and identify revenue-leakage risks. */
export async function reconcileSubscriptionBilling(organisationId?: string): Promise<BillingReconciliationReport> {
  return withCronContext(async (tx) => {
    const subs = await tx.subscription.findMany({
      where: {
        status: { in: ["active", "trialing", "past_due"] },
        ...(organisationId ? { organisationId } : {})
      },
      include: {
        usageRecords: {
          where: { reportedToStripeAt: null },
          select: { id: true }
        }
      }
    });

    const missingMeteredItemSubscriptionIds: string[] = [];
    const unreportedUsageRecordIds: string[] = [];

    for (const sub of subs) {
      const plan = getPlan(sub.planKey as PlanKey);
      if (plan.perUnitPence > 0 && !sub.stripeMeteredItemId) {
        missingMeteredItemSubscriptionIds.push(sub.id);
      }
      for (const rec of sub.usageRecords) {
        unreportedUsageRecordIds.push(rec.id);
      }
    }

    if (missingMeteredItemSubscriptionIds.length > 0 || unreportedUsageRecordIds.length > 0) {
      logEvent("warn", "billing.reconciliation.discrepancies", {
        missingMeteredItemCount: missingMeteredItemSubscriptionIds.length,
        unreportedUsageCount: unreportedUsageRecordIds.length
      });
    }

    return {
      checkedSubscriptions: subs.length,
      missingMeteredItemSubscriptionIds,
      unreportedUsageRecordIds
    };
  });
}

export async function currentAccessLevel(organisationId: string): Promise<"full" | "read_only" | "suspended"> {
  return withCronContext(async (tx) => {
    const sub = await tx.subscription.findFirst({ where: { organisationId } });
    if (!sub || !sub.firstFailedPaymentOn) return "full";
    const step = currentStep(
      sub.paymentMethod === "bacs_debit" ? "bacs_debit" : "card",
      iso(sub.firstFailedPaymentOn),
      iso(new Date())
    );
    return accessLevel(step);
  });
}

/** Sequential, gap-free invoice numbers — a UK VAT requirement. */
export async function nextInvoiceNumber(): Promise<string> {
  return withBillingWebhookContext(async (tx) => {
    const [row] = await tx.$queryRaw<Array<{ nextval: bigint }>>`
      SELECT nextval('vw_invoice_number_seq') AS nextval
    `;
    return `VW-${String(row?.nextval ?? 1000).padStart(6, "0")}`;
  });
}

export const sellerDetails = () => ({
  legalName: env.SELLER_LEGAL_NAME,
  address: env.SELLER_ADDRESS,
  vatNumber: env.SELLER_VAT_NUMBER ?? null,
  vatRegistered: sellerIsVatRegistered()
});

export const zero = pence(0) as Pence;
