import { formatMoney } from "@vw/core";
import { getBillingRules } from "@vw/rules";
import { planList } from "@vw/billing";
import { AsAt } from "@/components/AsAt";
import { BrandMark } from "@/components/BrandMark";
import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata = { title: "Pricing — Vince Workforce" };

/**
 * Published pricing.
 *
 * Five of the top ten UK vendors in this market are quote-only. Publishing
 * a price is itself the differentiator, so this page is a product surface,
 * not marketing collateral — and it renders from the same price book the
 * billing code charges from, so the two cannot drift apart.
 */
export default function PricingPage() {
  const rules = getBillingRules(new Date().toISOString().slice(0, 10));
  const vatRate = rules.ukVatRateBasisPoints.value / 100;
  const plans = planList().filter((plan) => plan.module === "sponsor");

  return (
    <main className="min-h-screen bg-surface-alt text-ink">
      <header className="bg-ink text-white">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between px-6 py-5">
          <BrandMark dark />
          <Link href="/" className="text-sm text-slate-200 transition hover:text-white">Back to home</Link>
        </div>
      </header>
      <section className="bg-ink px-6 pb-14 pt-8 text-white">
        <div className="mx-auto max-w-[1200px]">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-silver">Simple pricing</p>
          <h1 className="mt-4 text-4xl font-black tracking-[-0.06em] sm:text-5xl">Plans designed for growing organisations.</h1>
          <p className="mt-4 max-w-[62ch] text-base leading-7 text-slate-200">
        All prices exclude VAT and are billed monthly. UK customers pay {vatRate}% VAT;
        non-UK businesses with a verified VAT number are reverse-charged.
          </p>
      </div>
      <section className="mx-auto max-w-[1200px] px-6 py-12">
        <div className="grid gap-6 lg:grid-cols-3">
          {plans.map((plan, index) => (
            <div key={plan.key} className={`flex flex-col rounded-[30px] border p-6 ${index === 1 ? "border-ink bg-white text-ink shadow-lg" : "border-edge bg-white text-ink"}`}>
              <div className={`inline-flex w-fit rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] ${index === 1 ? "bg-ink text-white" : "bg-surface-alt text-ink-muted"}`}>{plan.name}</div>
              <div className="mt-7 flex items-end gap-2">
                <span className="text-5xl font-black tracking-[-0.06em]">{formatMoney(plan.basePence)}</span>
                <span className="text-sm text-slate-500">/ month</span>
              </div>
              <div className="mt-2 text-sm text-slate-500">{plan.description}</div>
              <div className="mt-6 space-y-3">
                {plan.features.slice(0, 3).map((feature) => <div key={feature} className="flex items-center gap-3 text-ink-soft"><span className="inline-block h-2.5 w-2.5 rounded-full bg-ink" />{feature}</div>)}
              </div>
              <div className="mt-6 border-t border-slate-200 pt-5 text-sm text-slate-600">Up to {plan.includedUnits} sponsored workers included</div>
              <Link href={`/signup?plan=${plan.key}`} className={`mt-8 inline-flex w-full items-center justify-center rounded-full px-5 py-3 text-sm font-semibold transition ${index === 1 ? "bg-ink text-white hover:bg-ink-soft" : "bg-surface-alt text-ink hover:bg-silver-light"}`}>Start free trial</Link>
            </div>
          ))}
        </div>
        </section>
        <ul className="mt-10 max-w-[62ch] space-y-1 text-[13px] text-slate-600">
          <li>· <strong className="text-slate-900">Unlimited admin users</strong> on every tier.</li>
          <li>· Billed on units <strong className="text-slate-900">active in the period</strong> — never peak headcount.</li>
          <li>· No implementation fee. No exit charge. Full data export at any time.</li>
          <li>· {rules.consumerPriceNoticeDays.value} days&apos; notice of any price change.</li>
        </ul>

        <AsAt version={rules.version} verifiedOn={rules.ukVatRateBasisPoints.verifiedOn} sourceUrl={rules.ukVatRateBasisPoints.sourceUrl} />
      </section>
      <SiteFooter />
    </main>
  );
}
