import Link from "next/link";
import { formatMoney, type Pence } from "@vw/core";
import { getPlan, type PlanKey } from "@vw/billing";
import { pageContext } from "@/lib/page-auth";
import { getSubscriptionSummary } from "@/lib/queries";
import { Shell } from "@/components/Shell";
import { StatePill } from "@/components/StatePill";

export const metadata = { title: "Subscription" };
export const dynamic = "force-dynamic";

export default async function SubscriptionPage() {
  const { ctx, organisationName, licenceNumber } = await pageContext();
  const { subscription, invoices } = await getSubscriptionSummary(ctx);

  const plan = subscription ? (() => {
    try {
      return getPlan(subscription.planKey as PlanKey);
    } catch {
      return null;
    }
  })() : null;

  const statusState =
    subscription?.status === "active" || subscription?.status === "trialing"
      ? "ok"
      : subscription?.status === "past_due" || subscription?.status === "unpaid"
        ? "critical"
        : "warn";

  return (
    <Shell organisationName={organisationName} licenceNumber={licenceNumber} current="/subscription">
      <div className="mb-6">
        <p className="label mb-2">Settings</p>
        <h1 className="text-2xl font-semibold tracking-tight">Subscription</h1>
        <p className="mt-1 text-[13.5px] text-ink-muted">
          Manage your Vince AI Workforce plan, billing period and payment history.
        </p>
      </div>

      <section className="card p-6">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-start">
          <div>
            <p className="label">Current plan</p>
            <h2 className="mt-2 text-2xl font-semibold text-ink-brand">
              {subscription
                ? `${plan?.name ?? subscription.planKey} (${subscription.status})`
                : "No active subscription"}
            </h2>
            <p className="mt-2 max-w-[55ch] text-[13.5px] text-ink-muted">
              {subscription
                ? `Current period ends ${subscription.currentPeriodEnd.toISOString().slice(0, 10)}. Payment method: ${subscription.paymentMethod.replace("_", " ")}.`
                : "Choose a plan to activate billing and start your 14-day free trial with unlimited admin users."}
            </p>
          </div>
          <StatePill state={statusState}>
            {subscription ? subscription.status : "Action needed"}
          </StatePill>
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link className="btn-primary" href="/settings/billing">
            {subscription ? "Manage billing & Stripe portal" : "Start subscription"}
          </Link>
          <Link className="btn" href="/pricing">
            Compare plans
          </Link>
        </div>
      </section>

      <section className="card mt-6 overflow-x-auto">
        <div className="border-b border-edge p-5">
          <h2 className="font-semibold text-ink-brand">Payment history</h2>
        </div>
        {invoices.length === 0 ? (
          <div className="p-10 text-center text-[13.5px] text-ink-muted">
            Invoices and payment receipts will appear here after your first billing event.
          </div>
        ) : (
          <table className="w-full min-w-[560px] text-[13px]">
            <thead className="bg-surface-sunk text-left">
              <tr>
                <th className="px-4 py-3 label">Invoice #</th>
                <th className="px-4 py-3 label">Date</th>
                <th className="px-4 py-3 label">Gross</th>
                <th className="px-4 py-3 label">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-edge">
              {invoices.map((inv) => (
                <tr key={inv.id}>
                  <td className="px-4 py-3 font-mono text-[12px]">{inv.invoiceNumber}</td>
                  <td className="px-4 py-3 font-mono text-[12px] tabular">
                    {inv.invoiceDate.toISOString().slice(0, 10)}
                  </td>
                  <td className="px-4 py-3 font-mono text-[12px] tabular">
                    {formatMoney(inv.grossPence as Pence)}
                  </td>
                  <td className="px-4 py-3">
                    <StatePill state={inv.status === "paid" ? "ok" : "warn"}>{inv.status}</StatePill>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </Shell>
  );
}
