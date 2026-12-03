import Link from "next/link";
import { getBillingRules } from "@vw/rules";
import { SiteHeader } from "@/components/landing/SiteHeader";
import { MarketingFooter } from "@/components/landing/MarketingFooter";

export const metadata = {
  title: "Terms of Service",
  description: "Terms of Service for Vince AI Workforce (England and Wales)."
};

export default function TermsPage() {
  const todayIso = new Date().toISOString().slice(0, 10);
  const billing = getBillingRules(todayIso);
  const vatRate = billing.ukVatRateBasisPoints.value / 100;
  const noticeDays = billing.consumerPriceNoticeDays.value;

  return (
    <div className="min-h-screen bg-surface-warm text-ink-brand">
      <SiteHeader />

      <main className="mx-auto max-w-[860px] px-5 py-14 sm:px-6 lg:py-20">
        <div className="mb-8">
          <Link href="/" className="text-[13.5px] font-medium text-ink-muted hover:text-ink-brand hover:underline">
            ← Back to home
          </Link>
          <p className="label mt-6">Legal</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink-brand sm:text-4xl">
            Terms of Service
          </h1>
          <p className="mt-2 text-[14px] text-ink-muted">
            Governing law: England and Wales · Provider: VINCE AI LTD (Company No. 17307271 · 128 City Road, London, EC1V 2NX, United Kingdom)
          </p>
        </div>

        <div className="space-y-8 rounded-xl border border-edge bg-surface p-6 text-[15px] leading-7 text-ink-soft sm:p-10">
          <section>
            <h2 className="text-lg font-bold text-ink-brand">1. Who we are</h2>
            <p className="mt-2">
              Vince AI Workforce is a product of{" "}
              <strong>VINCE AI LTD</strong> (registered in England and Wales under the Companies Act 2006, Company No. 17307271; registered office: 128 City Road, London, EC1V 2NX, United Kingdom; parent website:{" "}
              <a href="https://www.vinceai.co.uk" target="_blank" rel="noreferrer noopener" className="font-semibold text-ink-brand underline">
                www.vinceai.co.uk
              </a>
              ) (&ldquo;we&rdquo;, &ldquo;us&rdquo;, &ldquo;our&rdquo;). These Terms govern business-to-business (&ldquo;B2B&rdquo;) access by UK and international employers (&ldquo;Customer&rdquo;, &ldquo;you&rdquo;) to our workforce record-keeping and sponsor compliance software. Enquiries:{" "}
              <a href="mailto:support@vinceai.co.uk" className="font-semibold text-ink-brand underline">
                support@vinceai.co.uk
              </a>{" "}
              or{" "}
              <a href="mailto:hello@vinceai.co.uk" className="font-semibold text-ink-brand underline">
                hello@vinceai.co.uk
              </a>
              .
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-ink-brand">2. Software scope — no regulated immigration or legal advice</h2>
            <p className="mt-2">
              Vince AI Workforce provides administrative record-keeping, bank-holiday working-day deadline calculation, and audit-trail software. We are <strong>not</strong> a law firm, barrister chambers, or regulated immigration adviser under section 84 of the <strong>Immigration and Asylum Act 1999</strong>, and we are not regulated by the <strong>Immigration Advice Authority (IAA)</strong> or the <strong>Solicitors Regulation Authority (SRA)</strong>. Nothing in our software, templates, rule summaries, or support replies constitutes immigration, employment, payroll, or tax advice. You must obtain independent advice from an IAA-regulated adviser or SRA-regulated solicitor whenever legal judgement is required (for example, assessing SOC code eligibility, CoS genuineness, or complex TUPE transfers).
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-ink-brand">3. Home Office SMS boundary &amp; statutory employer responsibilities</h2>
            <p className="mt-2">
              The UK Home Office <strong>Sponsorship Management System (SMS)</strong> does not offer a public submission API, and Vince AI Workforce is independent of UK Visas and Immigration (UKVI) and GOV.UK. Accordingly, Vince AI Workforce <strong>does not submit reports, Certificates of Sponsorship (CoS), or applications directly to UKVI</strong>. Our software calculates indicative working-day deadlines (such as 10-working-day sponsored-worker change windows and 20-working-day organisation/Key Personnel windows under Home Office <em>Workers and Temporary Workers: Guidance for Sponsors Part 3</em>), surfaces potential salary or role divergence against entered CoS records, and stores the SMS submission reference numbers your Level 1 Users record. You remain solely responsible for conducting compliant Right to Work checks under section 15 of the <strong>Immigration, Asylum and Nationality Act 2006</strong>, issuing day-one written particulars under section 1 of the <strong>Employment Rights Act 1996</strong>, maintaining Appendix D evidence, and filing accurate reports in SMS.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-ink-brand">4. Subscriptions, free trial, and VAT</h2>
            <ul className="mt-2 list-disc space-y-2 pl-5">
              <li>
                <strong>Trial and billing:</strong> Eligible self-serve subscriptions start with a 14-day free trial via Stripe. Published plan prices are exclusive of VAT; where VAT applies following UK VAT registration, UK customers are charged {vatRate}% UK VAT and verified non-UK business customers with a valid VAT number are reverse-charged.
              </li>
              <li>
                <strong>Active-unit metering:</strong> Metered tiers count eligible workers active at the end of the billing period, never peak headcount during the month.
              </li>
              <li>
                <strong>Unlimited admin users:</strong> Every tier permits unlimited administrative users within your organisation.
              </li>
              <li>
                <strong>Price changes:</strong> We will give at least {noticeDays} days&apos; written notice before any increase to published subscription pricing takes effect.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-ink-brand">5. Payment recovery and access to records</h2>
            <p className="mt-2">
              If a subscription payment fails, we will notify your billing contacts. Read-only access to your existing compliance records is not removed during billing recovery so your organisation is never locked out of statutory inspection records because of an expired card.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-ink-brand">6. Customer data and security</h2>
            <p className="mt-2">
              You retain ownership of all workforce records uploaded to your workspace. You are responsible for ensuring you have a lawful basis under UK GDPR to store and process employee and sponsored-worker records in the platform, and for maintaining strong passwords and multi-factor authentication on privileged accounts. See our{" "}
              <Link href="/privacy" className="font-semibold text-ink-brand underline">
                Privacy Notice
              </Link>{" "}
              for details on how personal data is handled.
            </p>
          </section>

          <section id="refunds">
            <h2 className="text-lg font-bold text-ink-brand">7. Cancellation, refunds, and governing law</h2>
            <ul className="mt-2 list-disc space-y-2 pl-5">
              <li>
                <strong>14-day free trial &amp; no lock-in:</strong> You may cancel before your 14-day trial ends with no charge. There are no setup fees or exit penalties.
              </li>
              <li>
                <strong>Cancelling an active plan:</strong> You may cancel your subscription at any time through Billing Settings or by emailing{" "}
                <a href="mailto:support@vinceai.co.uk" className="font-semibold text-ink-brand underline">
                  support@vinceai.co.uk
                </a>
                . Access continues until the end of your current paid billing period, and you can request a full export of your organisation&apos;s records prior to account closure.
              </li>
              <li>
                <strong>Refund policy:</strong> Verified duplicate payments, billing errors, or unused prepaid annual fees refunded upon material service failure (or within 14 days of initial annual activation where unused) are returned to your original payment method—email{" "}
                <a href="mailto:support@vinceai.co.uk" className="font-semibold text-ink-brand underline">
                  support@vinceai.co.uk
                </a>{" "}
                with your invoice reference. Approved refunds are processed within 5 to 10 working days.
              </li>
            </ul>
            <p className="mt-3">
              These Terms (together with our Privacy Notice and any order confirmation) constitute the entire agreement under English law, subject to the <strong>Sale and Supply of Goods and Services / Unfair Contract Terms Act 1977</strong> framework for B2B contracts, and the courts of England and Wales have exclusive jurisdiction.
            </p>
          </section>
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
}
