import { pence, type Pence } from "@vw/core";
import { prisma } from "@vw/db";
import {
  accessLevel, buildDraftInvoice, calculateVat, classifyCustomer, currentStep,
  getPlan, planList, reportUsage, type BillableUnit, type PlanKey
} from "@vw/billing";
import { assertIsoDate, type IsoDate } from "@vw/workdays";
import { env, sellerIsVatRegistered } from "./env";

const iso = (d: Date): IsoDate => assertIsoDate(d.toISOString().slice(0, 10));

/**
 * Collect the units this organisation is billed for.
 *
 * Sponsor plans count SPONSORED WORKERS; People and Payroll count ACTIVE
 * EMPLOYEES. Counting the wrong thing overcharges the customer, so the plan
 * decides — never the caller.
 */
export async function collectBillableUnits(organisationId: string): Promise<BillableUnit[]> {
  const employees = await prisma.employee.findMany({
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
        // Sponsorship ends at the earlier of leaving and permission expiry.
        activeTo: e.leavingDate ? iso(e.leavingDate) : iso(e.sponsoredWorker.permissionExpiresOn),
        unit: "sponsored_worker"
      });
    }
  }
  return units;
}

/** The bill as it stands right now — shown in-app before it is charged. */
export async function previewInvoice(organisationId: string) {
  const sub = await prisma.subscription.findFirst({
    where: { organisationId, status: { in: ["active", "trialing", "past_due"] } }
  });
  if (!sub) return null;

  const org = await prisma.organisation.findUniqueOrThrow({ where: { id: organisationId } });
  const units = await collectBillableUnits(organisationId);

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
}

/** Report usage to Stripe at period end. Idempotent by construction. */
export async function reportPeriodUsage(subscriptionId: string) {
  const sub = await prisma.subscription.findUniqueOrThrow({ where: { id: subscriptionId } });
  if (!sub.stripeMeteredItemId) return null;

  const units = await collectBillableUnits(sub.organisationId);
  const periodStart = iso(sub.currentPeriodStart);
  const periodEnd = iso(sub.currentPeriodEnd);
  const plan = getPlan(sub.planKey as PlanKey);
  const idempotencyKey = `usage_${sub.id}_${periodStart}_${plan.meteredUnit}`;

  const existing = await prisma.usageRecord.findUnique({ where: { idempotencyKey } });
  if (existing?.reportedToStripeAt) return existing;

  const usage = await reportUsage({
    subscriptionItemId: sub.stripeMeteredItemId,
    planKey: sub.planKey as PlanKey,
    units, periodStart, periodEnd, idempotencyKey
  });

  return prisma.usageRecord.upsert({
    where: { idempotencyKey },
    create: {
      subscriptionId: sub.id, periodStart: sub.currentPeriodStart, periodEnd: sub.currentPeriodEnd,
      unit: usage.unit, billableUnits: usage.billableUnits,
      peakInPeriod: usage.peakInPeriod, everActiveInPeriod: usage.everActiveInPeriod,
      unitIds: usage.ids, idempotencyKey, reportedToStripeAt: new Date()
    },
    update: { reportedToStripeAt: new Date() }
  });
}

/**
 * Access level from the dunning state.
 *
 * Read access is NEVER removed while the account exists. A customer locked
 * out of their compliance records mid-audit will not come back, and their
 * Home Office deadlines do not pause because a card expired.
 */
export async function currentAccessLevel(organisationId: string): Promise<"full" | "read_only" | "suspended"> {
  const sub = await prisma.subscription.findFirst({ where: { organisationId } });
  if (!sub || !sub.firstFailedPaymentOn) return "full";
  const step = currentStep(
    sub.paymentMethod === "bacs_debit" ? "bacs_debit" : "card",
    iso(sub.firstFailedPaymentOn),
    iso(new Date())
  );
  return accessLevel(step);
}

/** Sequential, gap-free invoice numbers — a UK VAT requirement. */
export async function nextInvoiceNumber(): Promise<string> {
  const [row] = await prisma.$queryRaw<Array<{ nextval: bigint }>>`
    SELECT nextval('vw_invoice_number_seq') AS nextval
  `;
  return `VW-${String(row?.nextval ?? 1000).padStart(6, "0")}`;
}

/** A function, not a constant: reading env at module scope would defeat the
 *  lazy loading that keeps `next build` free of production secrets. */
export const sellerDetails = () => ({
  legalName: env.SELLER_LEGAL_NAME,
  address: env.SELLER_ADDRESS,
  vatNumber: env.SELLER_VAT_NUMBER ?? null,
  vatRegistered: sellerIsVatRegistered()
});

export const zero = pence(0) as Pence;
