import Link from "next/link";
import { pageContext } from "@/lib/page-auth";
import { Shell } from "@/components/Shell";
import { StatePill } from "@/components/StatePill";

export const metadata = { title: "Subscription" };

export default async function SubscriptionPage() {
  const { organisationName } = await pageContext();
  return (
    <Shell organisationName={organisationName} current="/subscription">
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
            <h2 className="mt-2 text-2xl font-semibold text-ink-brand">No active subscription</h2>
            <p className="mt-2 max-w-[55ch] text-[13.5px] text-ink-muted">
              Choose a plan to activate billing and start your 14-day free trial with unlimited admin users.
            </p>
          </div>
          <StatePill state="warn">Action needed</StatePill>
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link className="btn-primary" href="/pricing">
            View plans
          </Link>
          <Link className="btn" href="/settings/billing">
            Billing details
          </Link>
        </div>
      </section>

      <section className="card mt-6 overflow-x-auto">
        <div className="border-b border-edge p-5">
          <h2 className="font-semibold text-ink-brand">Payment history</h2>
        </div>
        <div className="p-10 text-center text-[13.5px] text-ink-muted">
          Invoices and payment receipts will appear here after your first billing event.
        </div>
      </section>
    </Shell>
  );
}
