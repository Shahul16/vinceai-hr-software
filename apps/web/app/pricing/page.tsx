import Link from "next/link";
import { getBillingRules } from "@vw/rules";
import { PricingCards } from "@/components/PricingCards";
import { SiteHeader } from "@/components/landing/SiteHeader";
import { MarketingFooter } from "@/components/landing/MarketingFooter";

export const metadata = { title: "Pricing" };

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
              Pricing plans · From £24/month ex-VAT
            </span>
            <Link href="/" className="text-[14px] font-medium text-silver-light transition hover:text-white">
              ← Back to home
            </Link>
          </div>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
            Clear B2B pricing with unlimited admin seats.
          </h1>
          <p className="mt-4 max-w-[62ch] text-base leading-7 text-silver-light sm:text-[17px]">
            Beat per-user portal pricing from day one. All plans start with a 14-day free trial, support promotion code <span className="font-mono font-semibold text-white">FIRST100</span> at checkout, and bill active sponsored workers rather than peak headcount ({vatRate}% UK VAT applies only once VAT-registered).
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-content px-6 py-14">
        <PricingCards />

        <div className="mt-12 rounded-xl border border-edge bg-surface p-6 sm:p-8">
          <h2 className="text-lg font-bold tracking-tight text-ink-brand">Included with every plan</h2>
          <ul className="mt-4 grid gap-3 text-[14.5px] text-ink-muted sm:grid-cols-2">
            <li>· <strong className="text-ink-brand">Unlimited admin &amp; Key Personnel seats</strong> on every tier.</li>
            <li>· Billed on <strong className="text-ink-brand">active workers in the period</strong> — never peak headcount.</li>
            <li>· Instant <strong className="text-ink-brand">Appendix D CSV &amp; JSON export</strong> with no lock-in fees.</li>
            <li>· {rules.consumerPriceNoticeDays.value} days&apos; written notice before any published price change.</li>
          </ul>
        </div>
      </section>

      <MarketingFooter />
    </div>
  );
}
