import { getBillingRules } from "@vw/rules";
import { AsAt } from "@/components/AsAt";
import { BrandMark } from "@/components/BrandMark";
import { PricingCards } from "@/components/PricingCards";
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
        All prices exclude VAT. Choose monthly or yearly billing below. UK customers pay {vatRate}% VAT;
        non-UK businesses with a verified VAT number are reverse-charged.
          </p>
      </div>
      <section className="mx-auto max-w-[1200px] px-6 py-12">
        <PricingCards />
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
