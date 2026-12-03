import Link from "next/link";
import { getBillingRules, getImmigrationRules } from "@vw/rules";
import { SiteHeader } from "@/components/landing/SiteHeader";
import { MarketingFooter } from "@/components/landing/MarketingFooter";

export const metadata = {
  title: "Privacy Notice",
  description: "UK GDPR Privacy Notice for Vince AI Workforce."
};

export default function PrivacyPage() {
  const todayIso = new Date().toISOString().slice(0, 10);
  const immigration = getImmigrationRules(todayIso);
  const billing = getBillingRules(todayIso);

  const rtwYears = immigration.rightToWorkRetentionYearsAfterEmployment.value;
  const sponsorYears = immigration.sponsorRecordRetentionYearsAfterEmployment.value;
  const vatYears = billing.vatInvoiceRetentionYears.value;

  return (
    <div className="min-h-screen bg-surface-warm text-ink-brand">
      <SiteHeader />

      <main className="mx-auto max-w-[860px] px-5 py-14 sm:px-6 lg:py-20">
        <div className="mb-8">
          <Link href="/" className="text-[13.5px] font-medium text-ink-muted hover:text-ink-brand hover:underline">
            ← Back to home
          </Link>
          <p className="label mt-6">Data protection</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink-brand sm:text-4xl">
            Privacy Notice
          </h1>
          <p className="mt-2 text-[14px] text-ink-muted">
            UK GDPR &amp; Data Protection Act 2018 · VINCE AI LTD (Company No. 17307271 · 128 City Road, London, EC1V 2NX, United Kingdom)
          </p>
        </div>

        <div className="space-y-8 rounded-xl border border-edge bg-surface p-6 text-[15px] leading-7 text-ink-soft sm:p-10">
          <section>
            <h2 className="text-lg font-bold text-ink-brand">1. Data Controller vs. Data Processor roles</h2>
            <p className="mt-2">
              <strong>VINCE AI LTD</strong> (Company No. 17307271, 128 City Road, London, EC1V 2NX, United Kingdom · parent website:{" "}
              <a href="https://www.vinceai.co.uk" target="_blank" rel="noreferrer noopener" className="font-semibold text-ink-brand underline">
                www.vinceai.co.uk
              </a>
              ) (&ldquo;we&rdquo;, &ldquo;us&rdquo;) acts under the <strong>UK General Data Protection Regulation (UK GDPR)</strong>, the <strong>Data Protection Act 2018</strong>, and the <strong>Privacy and Electronic Communications Regulations (PECR)</strong> as:
            </p>
            <ul className="mt-2 list-disc space-y-2 pl-5">
              <li>
                <strong>Data Controller</strong> for account registration, billing contacts, subscription invoices, and support correspondence with our business customers.
              </li>
              <li>
                <strong>Data Processor</strong> for employee, sponsored worker, absence, right-to-work, and compliance records uploaded by a subscribing employer (&ldquo;Customer&rdquo;), who remains the Data Controller for their staff data.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-ink-brand">2. What personal data we process and why</h2>
            <ul className="mt-2 list-disc space-y-2 pl-5">
              <li>
                <strong>Account &amp; security data:</strong> Name, work email, organisation details, encrypted password credentials, and multi-factor authentication tokens (lawful basis: performance of a contract and legitimate interests in securing accounts).
              </li>
              <li>
                <strong>Billing &amp; tax records:</strong> Business billing address, VAT registration status, and Stripe payment references (lawful basis: contract performance and UK tax legal obligations).
              </li>
              <li>
                <strong>Customer-managed workforce records:</strong> Processed strictly on the Customer&apos;s documented instructions to deliver HR and sponsor compliance record-keeping.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-ink-brand">3. Cookies (PECR compliance)</h2>
            <p className="mt-2">
              We use strictly necessary session cookies required for authentication and workspace security when you sign in. We do not place third-party advertising, cross-site tracking, or marketing analytics cookies on public pages.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-ink-brand">4. Retention periods</h2>
            <ul className="mt-2 list-disc space-y-2 pl-5">
              <li>
                <strong>Billing &amp; VAT records:</strong> Retained for {vatYears} years in line with UK VAT record-keeping obligations.
              </li>
              <li>
                <strong>Right-to-Work &amp; Sponsor records:</strong> Right-to-work check evidence is structured around employer retention duties (duration of employment plus {rtwYears} years per Home Office Code of Practice) and Appendix D sponsor records (duration of employment plus at least {sponsorYears} year, or until inspected by a compliance officer), subject to the Customer&apos;s instructions.
              </li>
              <li>
                <strong>Immutable audit &amp; check history:</strong> Right-to-work check entries and compliance audit logs are append-only within active workspaces so statutory inspection history cannot be overwritten or tampered with.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-ink-brand">5. Security, sub-processors &amp; international safeguards</h2>
            <p className="mt-2">
              Passwords are salted and hashed with Argon2id, authenticator TOTP secrets are encrypted at rest, and every workspace is tenant-isolated at the database layer. Core infrastructure partners operate strictly as sub-processors under data processing terms (cloud hosting via Vercel, PostgreSQL infrastructure via Supabase, payments via Stripe, and transactional authentication email via Resend).
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-ink-brand">6. Your UK GDPR rights &amp; complaints</h2>
            <p className="mt-2">
              Subject to UK GDPR exemptions, individuals have rights of access, rectification, erasure, restriction, data portability, and objection. Employees whose records are managed by their employer should contact their employer (as Data Controller) first. For account holder requests or data protection enquiries, email{" "}
              <a href="mailto:support@vinceai.co.uk" className="font-semibold text-ink-brand underline">
                support@vinceai.co.uk
              </a>
              . You also have the right to lodge a complaint with the UK Information Commissioner&apos;s Office (ICO) at{" "}
              <a href="https://ico.org.uk" target="_blank" rel="noreferrer noopener" className="font-semibold text-ink-brand underline">
                ico.org.uk
              </a>
              .
            </p>
          </section>
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
}
