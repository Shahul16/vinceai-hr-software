import Link from "next/link";
import { getBillingRules } from "@vw/rules";
import { PricingCards } from "@/components/PricingCards";
import { SiteHeader } from "@/components/landing/SiteHeader";
import { MarketingFooter } from "@/components/landing/MarketingFooter";

export const metadata = { title: "Pricing" };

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

  return (
    <div className="min-h-screen bg-surface-warm text-ink-brand">
      <SiteHeader />

      <section className="bg-grad-brand px-6 pb-16 pt-14 text-white">
        <div className="mx-auto max-w-content">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="text-[12px] font-semibold uppercase tracking-[0.16em] text-silver-brand">
              Pricing plans
            </span>
            <Link href="/" className="text-[14px] font-medium text-silver-light transition hover:text-white">
              ← Back to home
            </Link>
          </div>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
            Plans designed for growing organisations.
          </h1>
          <p className="mt-4 max-w-[60ch] text-base leading-7 text-silver-light sm:text-[17px]">
            All prices exclude VAT. Choose monthly or yearly billing below. UK businesses pay {vatRate}% VAT;
            verified non-UK businesses are reverse-charged.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-content px-6 py-14">
        <PricingCards />

        <div className="mt-12 rounded-xl border border-edge bg-surface p-6 sm:p-8">
          <h2 className="text-lg font-bold tracking-tight text-ink-brand">Included with every plan</h2>
          <ul className="mt-4 grid gap-3 text-[14.5px] text-ink-muted sm:grid-cols-2">
            <li>· <strong className="text-ink-brand">Unlimited admin users</strong> on every tier.</li>
            <li>· Billed on <strong className="text-ink-brand">active workers in the period</strong> — never peak headcount.</li>
            <li>· No setup fee. No exit charge. Data export available on request.</li>
            <li>· {rules.consumerPriceNoticeDays.value} days&apos; notice of any price change.</li>
          </ul>
        </div>
      </section>

      <MarketingFooter />
    </div>
  );
}
