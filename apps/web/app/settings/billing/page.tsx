import Link from "next/link";
import { redirect } from "next/navigation";
import { formatMoney, pence, type Pence } from "@vw/core";
import { previewInvoice, sellerDetails } from "@/lib/billing-service";
import { StatePill } from "@/components/StatePill";
import { Shell } from "@/components/Shell";
import { assertCanManageBilling, currentContext, organisationOf } from "@/lib/auth-context";
import { CheckoutButton } from "@/components/CheckoutButton";
import { getPlan, planList, type PlanKey } from "@vw/billing";
import { isDemoDeployment } from "@/lib/env";

export const metadata = { title: "Billing" };
export const dynamic = "force-dynamic";

/**
 * The billing screen.
 *
 * Principle: a customer should never be surprised by an invoice. This page
 * shows what they will be charged, what it was calculated from, and — when
 * a cheaper tier would suit them — says so before they work it out
 * themselves from a bill.
 */
export default async function BillingPage({
  searchParams
}: { searchParams: Promise<{ checkout?: string; plan?: string }> }) {
  const { plan: requestedPlan } = await searchParams;
  const planKey = planList().some((item) => item.key === requestedPlan)
    ? (requestedPlan as PlanKey)
    : undefined;

  if (isDemoDeployment()) {
    const demoPlan = getPlan(planKey ?? "sponsor_growth");
    const net = demoPlan.basePence;
    const vat = pence(Math.round(net * 0.2));
    const gross = pence(net + vat);

    return (
      <Shell organisationName="Vince AI Workforce Demo" current="/settings">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="label mb-2">Settings</p>
            <h1 className="text-2xl font-semibold tracking-tight text-ink-brand">Billing</h1>
            <p className="mt-1 text-[13.5px] text-ink-muted">
              {demoPlan.name} · Sample UK B2B VAT invoice preview
            </p>
          </div>
          <Link className="btn" href="/pricing">
            Compare plans
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-3 mb-8">
          <div className="card p-5 md:col-span-2">
            <h2 className="font-semibold mb-4 text-[13px]">Sample period breakdown</h2>
            <table className="w-full text-[13px]">
              <tbody>
                <tr className="border-b border-edge">
                  <td className="py-2">{demoPlan.name} base subscription (up to {demoPlan.includedUnits} sponsored workers)</td>
                  <td className="py-2 text-right tabular font-mono">{formatMoney(net, { showPence: true })}</td>
                </tr>
                <tr className="border-b border-edge">
                  <td className="py-2 text-ink-muted">Subtotal (ex VAT)</td>
                  <td className="py-2 text-right tabular font-mono">{formatMoney(net, { showPence: true })}</td>
                </tr>
                <tr className="border-b border-edge">
                  <td className="py-2 text-ink-muted">UK VAT at 20%</td>
                  <td className="py-2 text-right tabular font-mono">{formatMoney(vat, { showPence: true })}</td>
                </tr>
                <tr>
                  <td className="py-2 font-semibold">Total</td>
                  <td className="py-2 text-right tabular font-mono font-semibold">{formatMoney(gross, { showPence: true })}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="card p-5">
            <h2 className="font-semibold mb-3 text-[13px]">Metering transparency</h2>
            <p className="text-[12.5px] text-ink-muted mb-4">
              Billed on active sponsored workers at period end — never peak headcount. Unlimited admin users included.
            </p>
            <dl className="text-[12.5px] space-y-2">
              <div className="flex justify-between">
                <dt className="text-ink-muted">Active sponsored workers</dt>
                <dd className="tabular font-mono">2</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-muted">Peak in period</dt>
                <dd className="tabular font-mono">
                  3 <span className="ml-1"><StatePill state="ok">not billed</StatePill></span>
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </Shell>
    );
  }

  const auth = await currentContext();
  if (!auth.ok) redirect(auth.failure.kind === "mfa_required" ? "/login?mfa=1" : "/login");
  const denied = assertCanManageBilling(auth.ctx);
  if (denied) redirect("/dashboard");
  const organisationId = auth.ctx.organisationId;
  const preview = await previewInvoice(organisationId);
  const organisation = await organisationOf(auth.ctx);

  if (!preview) {
    const selectedPlan = getPlan(planKey ?? "sponsor_growth");
    const sponsorPlans = planList().filter((p) => p.module === "sponsor");
    return (
      <Shell organisationName={organisation?.name ?? "Vince AI Workforce"} current="/settings">
        <div className="max-w-narrow space-y-6">
          <div>
            <p className="label mb-2">Settings</p>
            <h1 className="text-2xl font-semibold mb-1">Billing</h1>
            <p className="text-ink-muted text-[13.5px]">
              {organisation?.name ?? "Organisation"} · No active subscription yet.{" "}
              <Link className="underline text-ink-brand" href="/pricing">Compare all plans</Link>.
            </p>
          </div>

          <div className="card p-5 space-y-4">
            <div>
              <p className="text-[12px] font-medium text-ink-muted">Selected plan</p>
              <p className="mt-1 text-base font-semibold text-ink-brand">
                {selectedPlan.name} — {formatMoney(selectedPlan.basePence)} / month ex-VAT
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {sponsorPlans.map((p) => (
                  <Link
                    key={p.key}
                    href={`/settings/billing?plan=${p.key}`}
                    className={`rounded-pill border px-3 py-1 text-[12px] font-medium transition ${
                      p.key === selectedPlan.key
                        ? "border-ink-brand bg-ink-brand text-white"
                        : "border-edge text-ink-soft hover:border-edge-strong"
                    }`}
                  >
                    {p.name} ({formatMoney(p.basePence)})
                  </Link>
                ))}
              </div>
            </div>
            <CheckoutButton planKey={selectedPlan.key} />
          </div>
        </div>
      </Shell>
    );
  }

  const { draft, vat, plan, subscription, taxStatus } = preview;
  const seller = sellerDetails();
  const unitLabel = plan.meteredUnit === "sponsored_worker" ? "sponsored workers" : "employees";

  return (
    <Shell organisationName={organisation?.name ?? "Vince AI Workforce"} current="/settings">
      <h1 className="text-2xl font-semibold mb-1">Billing</h1>
      <p className="text-ink-muted text-[13px] mb-8">
        {plan.name} · billing period ends {draft.period.periodEnd}
      </p>

      {subscription.bacsMandateStatus === "pending" ? (
        <div className="card p-4 mb-6 border-l-[3px] border-l-state-info bg-state-infoBg">
          <p className="text-[13px]">
            <strong>Your Direct Debit mandate is being set up.</strong> Bacs takes a few working
            days. Your account is fully active in the meantime — nothing is on hold.
          </p>
        </div>
      ) : null}

      {subscription.accessLevel !== "full" ? (
        <div className="card p-4 mb-6 border-l-[3px] border-l-state-critical bg-state-criticalBg">
          <p className="text-[13px]">
            <strong>We could not collect your payment.</strong> Your records stay readable and your
            evidence packs keep working — we will not lock you out of compliance data over a payment
            problem. Please update your payment method.
          </p>
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-3 mb-8">
        <div className="card p-5 md:col-span-2">
          <h2 className="font-semibold mb-4 text-[13px]">This period</h2>
          <table className="w-full text-[13px]">
            <tbody>
              {draft.lines.map((l) => (
                <tr key={l.description} className="border-b border-edge last:border-0">
                  <td className="py-2">{l.description}</td>
                  <td className="py-2 text-right tabular font-mono">{formatMoney(l.amountPence, { showPence: true })}</td>
                </tr>
              ))}
              <tr className="border-b border-edge">
                <td className="py-2 text-ink-muted">Subtotal (ex VAT)</td>
                <td className="py-2 text-right tabular font-mono">{formatMoney(vat.netPence, { showPence: true })}</td>
              </tr>
              <tr className="border-b border-edge">
                <td className="py-2 text-ink-muted">
                  {vat.reverseCharge ? "VAT (reverse charge)" : `VAT at ${vat.vatRateBasisPoints / 100}%`}
                </td>
                <td className="py-2 text-right tabular font-mono">{formatMoney(vat.vatPence, { showPence: true })}</td>
              </tr>
              <tr>
                <td className="py-2 font-semibold">Total</td>
                <td className="py-2 text-right tabular font-mono font-semibold">
                  {formatMoney(vat.grossPence, { showPence: true })}
                </td>
              </tr>
            </tbody>
          </table>

          {vat.invoiceNote ? (
            <p className="text-[12px] text-ink-muted mt-3 border-t border-edge pt-3">{vat.invoiceNote}</p>
          ) : null}

          {!seller.vatRegistered ? (
            <p className="text-[12px] text-ink-muted mt-3 border-t border-edge pt-3">
              {seller.legalName} is not currently VAT-registered, so no VAT is charged.
            </p>
          ) : null}
        </div>

        <div className="card p-5">
          <h2 className="font-semibold mb-3 text-[13px]">How this was calculated</h2>
          <p className="text-[12.5px] text-ink-muted mb-4">{draft.explanation}</p>
          <dl className="text-[12.5px] space-y-1.5">
            <div className="flex justify-between">
              <dt className="text-ink-muted">Billed {unitLabel}</dt>
              <dd className="tabular font-mono">{draft.usage.billableUnits}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-muted">Peak in period</dt>
              <dd className="tabular font-mono">
                {draft.usage.peakInPeriod}
                {draft.usage.peakInPeriod > draft.usage.billableUnits ? (
                  <span className="ml-2"><StatePill state="ok">not billed</StatePill></span>
                ) : null}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-muted">Active at any point</dt>
              <dd className="tabular font-mono">{draft.usage.everActiveInPeriod}</dd>
            </div>
          </dl>
        </div>
      </div>

      {draft.betterPlan ? (
        <div className="card p-4 mb-8 border-l-[3px] border-l-state-ok bg-state-okBg">
          <p className="text-[13px]">
            <strong>You would pay less on a different plan.</strong> Switching to{" "}
            {draft.betterPlan.key.replace(/_/g, " ")} would save{" "}
            <span className="tabular font-mono">
              {formatMoney(draft.betterPlan.savesPence as Pence, { showPence: true })}
            </span>{" "}
            a month at your current headcount.
          </p>
          <form action="/api/billing/portal" method="post" className="mt-3">
            <button className="btn" type="submit">Change plan</button>
          </form>
        </div>
      ) : null}

      <div className="flex gap-3">
        <form action="/api/billing/portal" method="post">
          <button className="btn" type="submit">Manage payment method &amp; invoices</button>
        </form>
      </div>

      <p className="asat mt-8">
        Tax treatment: {taxStatus.kind.replace(/_/g, " ")} ·{" "}
        {seller.vatRegistered ? `VAT number ${seller.vatNumber}` : "not VAT-registered"}
      </p>
    </Shell>
  );
}
