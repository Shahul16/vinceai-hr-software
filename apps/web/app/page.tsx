import Link from "next/link";
import Image from "next/image";
import { getBillingRules, getImmigrationRules } from "@vw/rules";
import { PricingCards } from "@/components/PricingCards";
import { SiteHeader } from "@/components/landing/SiteHeader";
import { InteractiveDashboardPreview } from "@/components/landing/InteractiveDashboardPreview";
import { AutomationShowcase } from "@/components/landing/AutomationShowcase";
import { OnboardingWorkflowShowcase } from "@/components/landing/OnboardingWorkflowShowcase";
import { RolesAndCapabilities } from "@/components/landing/RolesAndCapabilities";
import { FaqAccordion } from "@/components/landing/FaqAccordion";
import { MarketingFooter } from "@/components/landing/MarketingFooter";

export default function HomePage() {
  const todayIso = new Date().toISOString().slice(0, 10);
  const immigration = getImmigrationRules(todayIso);
  const billing = getBillingRules(todayIso);

  const reportingDays = immigration.ukviReportingWorkingDays.value;
  const vatRate = billing.ukVatRateBasisPoints.value / 100;
  const noticeDays = billing.consumerPriceNoticeDays.value;

  const pillars = [
    {
      num: "1",
      title: "Synchronise",
      summary:
        "Maintain one employee and Certificate of Sponsorship ledger so HR updates never drift out of sync with Home Office data."
    },
    {
      num: "2",
      title: "Calculate",
      summary:
        "Apply England & Wales, Scotland, and Northern Ireland bank holidays automatically to 10-working-day and 20-working-day SMS windows."
    },
    {
      num: "3",
      title: "Evidence",
      summary:
        "Preserve append-only Section 15 Right-to-Work checks, SMS submission references, and one-click Appendix D audit packs."
    }
  ];

  const guarantees = [
    {
      title: "Zero Per-Seat Admin Tax",
      description: "Invite directors, Authorising Officers, and HR coordinators at £0 extra per admin user."
    },
    {
      title: "Immutable Audit Ledger",
      description: "Right-to-Work checks and audit events are append-only — past compliance decisions stay inspectable."
    },
    {
      title: "Active-Worker Fair Billing",
      description: `Clear UK pricing starting from £24/mo ex-VAT with ${noticeDays} days' written notice on updates.`
    },
    {
      title: "Part of VINCE AI LTD",
      description: "Built and supported in London by VINCE AI LTD (Company No. 17307271 · software support only, not legal advice)."
    }
  ];

  const faqItems = [
    {
      question: "How does Vince AI Workforce work?",
      answer:
        "It pairs day-to-day UK HR operations with Sponsor Licence compliance on a single database record. Whenever a salary, role title, work location, leaving date, or unauthorised absence is recorded, Vince AI evaluates Home Office Part 3 reporting triggers and starts the exact working-day deadline clock automatically."
    },
    {
      question: "Does Vince AI Workforce give regulated immigration or legal advice?",
      answer:
        "No. Vince AI Workforce is compliance and record-keeping software operated by VINCE AI LTD. We are not regulated by the Immigration Advice Authority (IAA) or Solicitors Regulation Authority (SRA). Always consult a qualified UK immigration adviser or solicitor where legal judgement is required."
    },
    {
      question: "Does Vince AI submit reports directly to the Home Office SMS?",
      answer:
        "No. There is no public Home Office Sponsorship Management System (SMS) API, and we are independent of GOV.UK and UKVI. Vince AI detects reportable changes, calculates 10-working-day or 20-working-day deadlines using UK regional bank holidays, and records the SMS confirmation reference entered by your Key Personnel."
    },
    {
      question: "How does pricing beat traditional UK sponsor portals?",
      answer:
        `Plans start at £24/month (up to 5 sponsored workers), £45/month (up to 20 sponsored workers), and £69/month (up to 50 sponsored workers) ex-VAT — undercutting typical £25–£75/month per-seat portals while including unlimited admin seats and a 14-day free trial. Non-UK businesses with a verified VAT number pay ${vatRate === 20 ? "0% (reverse charge)" : "0%"}; UK VAT applies only once VAT registration is active.`
    },
    {
      question: "What security and UK GDPR safeguards are in place?",
      answer:
        "Workspaces are strictly tenant-isolated, passwords use Argon2id hashing, privileged accounts support authenticator MFA, and Right-to-Work verification logs are append-only in line with Section 15 of the Immigration, Asylum and Nationality Act 2006."
    },
    {
      question: "Can we cancel anytime and export Appendix D inspection packs?",
      answer:
        "Yes. Every workspace includes instant Appendix D CSV and JSON audit exports at any time, plus self-serve Stripe Customer Portal cancellation with zero lock-in fees or exit charges."
    }
  ];

  return (
    <div className="min-h-screen bg-surface-warm text-ink-brand">
      <SiteHeader />

      {/* 1. Hero + Interactive Workspace */}
      <section className="bg-grad-brand pb-28 pt-14 text-white sm:pb-36 sm:pt-20">
        <div className="mx-auto max-w-content px-5 text-center sm:px-6">
          <div className="mx-auto max-w-[820px]">
            <p className="text-[12px] font-semibold uppercase tracking-[0.18em] text-silver-brand">
              By VINCE AI LTD · Built for UK Employers &amp; Key Personnel
            </p>

            <h1 className="mt-4 text-4xl font-extrabold tracking-[-0.03em] text-white sm:text-5xl lg:text-[58px] lg:leading-[1.08]">
              One Shared Ledger for HR Operations &amp; UKVI Sponsor Duties
            </h1>

            <p className="mx-auto mt-5 max-w-[62ch] text-base leading-7 text-silver-light sm:text-lg">
              Connect employee records, Section 15 Right-to-Work checks, and 10-day / 20-day SMS reporting deadlines in one audit-ready portal — starting from £24/month with unlimited admin seats.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <Link
                href="/signup"
                className="btn-pill bg-white text-ink-brand shadow-lg hover:bg-silver-light"
              >
                Start 14-day free trial
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex min-h-[44px] items-center px-3 text-[15px] font-medium text-silver-light transition hover:text-white hover:underline"
              >
                Inspect compliance lifecycle →
              </a>
            </div>
          </div>

          <InteractiveDashboardPreview reportingWorkingDays={reportingDays} />
        </div>
      </section>

      {/* 2. Floating 4-Column Proof Bar */}
      <section className="relative z-10 mx-auto -mt-14 max-w-content px-5 sm:px-6" aria-label="Platform architecture highlights">
        <div className="grid grid-cols-2 divide-y divide-white/10 overflow-hidden rounded-xl border border-white/15 bg-ink-brand text-white shadow-elevated lg:grid-cols-4 lg:divide-x lg:divide-y-0">
          {[
            { value: "£24 / mo", label: "Lower than £25–£75 portals" },
            { value: `${reportingDays} / 20d`, label: "Worker & org SMS clocks" },
            { value: "Appendix D", label: "CSV & JSON inspection packs" },
            { value: "Unlimited", label: "Admin & Key Personnel seats" }
          ].map((stat) => (
            <div key={stat.label} className="px-6 py-7 text-center">
              <div className="text-2xl font-extrabold tracking-tight text-white tabular sm:text-3xl">
                {stat.value}
              </div>
              <div className="mt-1.5 text-[11.5px] font-semibold uppercase tracking-[0.12em] text-silver-brand">
                {stat.label}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Statutory Rule Engine Showcase */}
      <section id="features" className="mx-auto max-w-content px-5 py-20 sm:px-6 lg:py-28">
        <AutomationShowcase />
      </section>

      {/* 4. Architecture Pillars */}
      <section id="about" className="border-y border-edge bg-surface py-20 lg:py-28">
        <div className="mx-auto max-w-content px-5 sm:px-6">
          <div className="mx-auto max-w-3xl text-center">
            <span className="label">Why disconnected trackers fail inspections</span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-ink-brand sm:text-4xl">
              Synchronise payroll changes, Right to Work, and sponsor duties automatically
            </h2>
            <p className="mt-5 text-base leading-7 text-ink-muted sm:text-[17px]">
              Compliance breaches rarely come from missing a spreadsheet row — they happen when HR updates salary or site hours without triggering an SMS duty. Vince AI Workforce runs both in a single transaction.
            </p>
          </div>

          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {pillars.map((pillar) => (
              <div
                key={pillar.num}
                className="rounded-xl border border-edge bg-surface-sunk p-7 transition hover:border-edge-strong hover:bg-surface hover:shadow-md"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-pill bg-ink-brand text-sm font-bold text-white">
                  {pillar.num}
                </span>
                <h3 className="mt-5 text-xl font-extrabold tracking-tight text-ink-brand">
                  {pillar.title}
                </h3>
                <p className="mt-2.5 text-[15px] leading-7 text-ink-muted">{pillar.summary}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Guided 4-Stage Audit Lifecycle */}
      <section id="how-it-works" className="mx-auto max-w-content px-5 py-20 sm:px-6 lg:py-28">
        <OnboardingWorkflowShowcase />
      </section>

      {/* 6. Commercial & Statutory Guarantees */}
      <section className="border-y border-edge bg-surface py-20 lg:py-28">
        <div className="mx-auto max-w-content px-5 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <span className="label">Built for UK corporate governance</span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-ink-brand sm:text-4xl">
              Clear software boundaries &amp; transparent pricing
            </h2>
            <p className="mt-4 text-base leading-7 text-ink-muted">
              No per-seat admin penalties, immutable check logs, and direct B2B clarity backed by VINCE AI LTD.
            </p>
          </div>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {guarantees.map((item) => (
              <div key={item.title} className="rounded-xl border border-edge bg-surface-sunk p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-edge bg-surface">
                  <Image
                    src="/brand-assets/svg/workforce-mark.svg"
                    alt=""
                    width={22}
                    height={22}
                    className="h-5 w-5"
                  />
                </div>
                <h3 className="mt-5 text-[17px] font-bold tracking-tight text-ink-brand">
                  {item.title}
                </h3>
                <p className="mt-2 text-[14px] leading-6 text-ink-muted">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Roles, Capabilities & Market Comparison */}
      <section id="compare" className="bg-surface py-20 lg:py-28">
        <div className="mx-auto max-w-content px-5 sm:px-6">
          <RolesAndCapabilities />

          <div className="mt-20 rounded-xl border border-edge bg-surface-warm p-6 sm:p-10">
            <div className="max-w-2xl">
              <span className="label">UK market benchmark</span>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-ink-brand sm:text-3xl">
                More sponsored capacity at lower cost than per-seat portals
              </h2>
              <p className="mt-3 text-[15px] leading-7 text-ink-muted">
                Traditional UK sponsor portals charge £25–£75/month for just 5–20 total users (or force quote-only enterprise contracts). Vince AI beats entry and mid-tier market rates while keeping admin seats unlimited.
              </p>
            </div>

            <div className="mt-8 overflow-x-auto rounded-lg border border-edge bg-surface">
              <table className="w-full min-w-[680px] text-left text-[14px]">
                <thead className="bg-surface-sunk">
                  <tr>
                    <th className="px-5 py-3.5 label">Capability</th>
                    <th className="px-5 py-3.5 text-[12px] font-bold uppercase tracking-[0.08em] text-ink-brand">
                      Vince AI Workforce
                    </th>
                    <th className="px-5 py-3.5 label">Budget Per-User Portals</th>
                    <th className="px-5 py-3.5 label">Enterprise Quote-Only Suites</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-edge">
                  {[
                    [
                      "Entry & mid pricing",
                      "£24 / £45 / £69 per month ex-VAT",
                      "£25 / £50 / £75 per month (capped seats)",
                      "£100+/mo or opaque sales quotes"
                    ],
                    [
                      "Sponsored capacity included",
                      "5 / 20 / 50 sponsored workers",
                      "5 / 10 / 20 total users (incl. admins)",
                      "Fixed annual band lock-ins"
                    ],
                    [
                      "Admin & Key Personnel seats",
                      "Unlimited across every plan (£0)",
                      "Consumes your paid user allowance",
                      "Additional seat or licence surcharges"
                    ],
                    [
                      "HR + CoS divergence detection",
                      "Transactional salary, role & site checks",
                      "Manual spreadsheet or separate tabs",
                      "Split modules or add-on fees"
                    ],
                    [
                      "Appendix D & UK bank holidays",
                      "Instant CSV/JSON + EW / SCT / NI clocks",
                      "Generic calendar alerts",
                      "Manual compliance packs"
                    ]
                  ].map(([feature, vince, budget, legacy]) => (
                    <tr key={feature}>
                      <td className="px-5 py-3.5 font-semibold text-ink-brand">{feature}</td>
                      <td className="px-5 py-3.5 font-semibold text-ink-brand">{vince}</td>
                      <td className="px-5 py-3.5 text-ink-muted">{budget}</td>
                      <td className="px-5 py-3.5 text-ink-muted">{legacy}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Pricing Plans */}
      <section id="pricing" className="bg-grad-brand py-20 text-white lg:py-28">
        <div className="mx-auto max-w-content px-5 sm:px-6">
          <div className="mx-auto mb-10 max-w-2xl text-center">
            <span className="text-[12px] font-semibold uppercase tracking-[0.16em] text-silver-brand">
              Transparent B2B pricing
            </span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Lower monthly cost. Twice the mid-tier worker headroom.
            </h2>
            <p className="mt-4 text-base leading-7 text-silver-light">
              Start with a 14-day free trial. All plans include unlimited admin users and Appendix D audit exports (launch code <span className="font-mono font-semibold text-white">FIRST100</span> eligible at checkout).
            </p>
          </div>

          <PricingCards dark />

          <p className="mt-8 text-center text-[13.5px] text-silver-brand">
            No setup fee · No exit charge · Appendix D CSV/JSON export included
          </p>
        </div>
      </section>

      {/* 9. FAQ + Final CTA */}
      <section id="faq" className="mx-auto max-w-content px-5 py-20 sm:px-6 lg:py-28">
        <div className="grid gap-10 lg:grid-cols-[0.75fr_1.25fr]">
          <div>
            <span className="label">Questions &amp; legal boundaries</span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-ink-brand sm:text-4xl">
              Direct answers for UK sponsors
            </h2>
            <p className="mt-4 text-base leading-7 text-ink-muted">
              Questions about switching from spreadsheets, CoS salary alignment, or company onboarding? Email{" "}
              <a href="mailto:support@vinceai.co.uk" className="font-semibold text-ink-brand underline">
                support@vinceai.co.uk
              </a>{" "}
              or visit parent company{" "}
              <a
                href="https://www.vinceai.co.uk"
                target="_blank"
                rel="noreferrer noopener"
                className="font-semibold text-ink-brand underline"
              >
                vinceai.co.uk
              </a>
              .
            </p>
          </div>

          <FaqAccordion items={faqItems} />
        </div>

        <div className="mt-20 rounded-xl bg-grad-brand p-8 text-white shadow-elevated sm:p-12">
          <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
            <div>
              <div className="flex items-center gap-3">
                <Image
                  src="/brand-assets/svg/workforce-app-icon.svg"
                  alt="Vince AI Workforce"
                  width={44}
                  height={44}
                  className="h-11 w-11 rounded-lg border border-white/15"
                />
                <span className="text-[12px] font-semibold uppercase tracking-[0.14em] text-silver-brand">
                  A product by VINCE AI LTD · vinceai.co.uk
                </span>
              </div>
              <h2 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-4xl">
                Ready for inspection-grade sponsor compliance?
              </h2>
              <p className="mt-3 max-w-[55ch] text-base leading-7 text-silver-light">
                Open your workspace today, import or add sponsored staff, and keep Section 15 checks and SMS deadlines synced on one shared record.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 lg:justify-end">
              <Link href="/signup" className="btn-pill bg-white text-ink-brand hover:bg-silver-light">
                Start 14-day free trial
              </Link>
              <Link
                href="/login"
                className="inline-flex min-h-[44px] items-center px-3 text-[15px] font-medium text-silver-light hover:text-white hover:underline"
              >
                Sign in →
              </Link>
            </div>
          </div>
        </div>
      </section>

      <MarketingFooter />
    </div>
  );
}
