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
      title: "Manage",
      summary:
        "Keep every employee profile, contract, right-to-work check, and sponsorship file in one shared workspace."
    },
    {
      num: "2",
      title: "Track",
      summary:
        "Monitor leave, attendance, salary alignment against Certificates of Sponsorship, and open reporting duties."
    },
    {
      num: "3",
      title: "Alert",
      summary:
        "Receive advance working-day reminders before visas, passports, right-to-work follow-ups, or SMS deadlines lapse."
    }
  ];

  const guarantees = [
    {
      title: "Access Anywhere",
      description: "Manage your workforce and sponsor records securely from any UK or overseas browser."
    },
    {
      title: "UK-Ready Security",
      description: "Strict company data separation, two-factor authentication, and immutable check history."
    },
    {
      title: "Fair Active Billing",
      description: `Transparent pricing with unlimited admin users and ${noticeDays} days' notice on any price update.`
    },
    {
      title: "UK Product Support",
      description: "Help with setup, billing and workspace questions from our UK team (software support only, not legal or immigration advice)."
    }
  ];

  const faqItems = [
    {
      question: "How does Vince AI Workforce work?",
      answer:
        "It connects HR records and UKVI sponsor duties over one shared employee profile. When a salary, work location, absence, or visa detail changes, Vince AI checks what needs attention and calculates your working-day deadline automatically."
    },
    {
      question: "Is Vince AI Workforce connected to UKVCAS (TLScontact)?",
      answer:
        "No. UKVCAS (operated by TLScontact on GOV.UK) is the official service individual visa applicants use for in-country biometrics and document enrolment. Vince AI Workforce is the employer HR and UKVI sponsor compliance platform used to manage sponsored workers, right-to-work checks, and reporting duties."
    },
    {
      question: "Does Vince AI submit reports directly to the Home Office?",
      answer:
        "No. There is no public Home Office Sponsor Management System (SMS) API, so Vince AI Workforce does not submit directly to the Home Office. Instead, we compute the working-day deadline, prepare the details your Key Personnel need to file in SMS, and store your submission reference for audit inspection."
    },
    {
      question: "How is our company and employee data secured?",
      answer:
        "Every organisation's records are strictly isolated. Passwords use strong encryption, privileged accounts support authenticator-app MFA, and right-to-work check history is preserved rather than overwritten."
    },
    {
      question: "How does pricing and billing work?",
      answer:
        `All plans start with a 14-day free trial and include unlimited admin users. Prices exclude ${vatRate}% UK VAT (reverse charge applies for verified non-UK businesses). You are billed on active sponsored workers, never peak headcount.`
    },
    {
      question: "Can we cancel or export our records?",
      answer:
        "Yes. There are no setup fees or exit penalties. You can manage or cancel your subscription from Billing Settings or email support@vinceai.co.uk, and request an export of your organisation's records prior to closure."
    }
  ];

  return (
    <div className="min-h-screen bg-surface-warm text-ink-brand">
      <SiteHeader />

      {/* 1. Hero + Interactive Workspace Preview */}
      <section className="bg-grad-brand pb-28 pt-14 text-white sm:pb-36 sm:pt-20">
        <div className="mx-auto max-w-content px-5 text-center sm:px-6">
          <div className="mx-auto max-w-[780px]">
            <p className="text-[12px] font-semibold uppercase tracking-[0.18em] text-silver-brand">
              UK Sponsor Licence &amp; HR Compliance
            </p>

            <h1 className="mt-4 text-4xl font-extrabold tracking-[-0.03em] text-white sm:text-5xl lg:text-[60px] lg:leading-[1.08]">
              UK Sponsor Licence Compliance Software
            </h1>

            <p className="mx-auto mt-5 max-w-[60ch] text-base leading-7 text-silver-light sm:text-lg">
              Manage sponsored employees, right-to-work checks, and HR records on one shared system—built for UK employers who want audit-ready clarity without per-seat penalties.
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
                See how it works →
              </a>
            </div>
          </div>

          <InteractiveDashboardPreview reportingWorkingDays={reportingDays} />
        </div>
      </section>

      {/* 2. Floating 4-Column Product Proof Bar */}
      <section className="relative z-10 mx-auto -mt-14 max-w-content px-5 sm:px-6" aria-label="Platform highlights">
        <div className="grid grid-cols-2 divide-y divide-white/10 overflow-hidden rounded-xl border border-white/15 bg-ink-brand text-white shadow-elevated lg:grid-cols-4 lg:divide-x lg:divide-y-0">
          {[
            { value: "1 record", label: "Shared HR & sponsor file" },
            { value: `${reportingDays} days`, label: "Working-day SMS tracking" },
            { value: "4 nations", label: "UK bank holiday calendars" },
            { value: "£0 / seat", label: "Unlimited admin users" }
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

      {/* 3. Automate UKVI Sponsor Licence Compliance */}
      <section id="features" className="mx-auto max-w-content px-5 py-20 sm:px-6 lg:py-28">
        <AutomationShowcase />
      </section>

      {/* 4. What is Vince AI Workforce? + 3 Pillars */}
      <section id="about" className="border-y border-edge bg-surface py-20 lg:py-28">
        <div className="mx-auto max-w-content px-5 sm:px-6">
          <div className="mx-auto max-w-3xl text-center">
            <span className="label">What is Vince AI Workforce?</span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-ink-brand sm:text-4xl">
              One employee record for HR and sponsor compliance
            </h2>
            <p className="mt-5 text-base leading-7 text-ink-muted sm:text-[17px]">
              Most compliance gaps happen between disconnected HR spreadsheets and sponsor licence trackers. Vince AI Workforce unites employee onboarding, right-to-work checks, leave, and UKVI reporting duties on a single shared record.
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

      {/* 5. Guided 4-Step Onboarding & Compliance Workflow */}
      <section id="how-it-works" className="mx-auto max-w-content px-5 py-20 sm:px-6 lg:py-28">
        <OnboardingWorkflowShowcase />
      </section>

      {/* 6. Simple Licensing & 4 Guarantees */}
      <section className="border-y border-edge bg-surface py-20 lg:py-28">
        <div className="mx-auto max-w-content px-5 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <span className="label">Why employers choose Vince AI</span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-ink-brand sm:text-4xl">
              Simple licensing designed to grow with your team
            </h2>
            <p className="mt-4 text-base leading-7 text-ink-muted">
              No per-admin user surcharges, no hidden setup charges, and no peak-headcount billing traps.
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

      {/* 7. Roles, Capabilities & UK Market Benchmark Comparison */}
      <section id="compare" className="bg-surface py-20 lg:py-28">
        <div className="mx-auto max-w-content px-5 sm:px-6">
          <RolesAndCapabilities />

          <div className="mt-20 rounded-xl border border-edge bg-surface-warm p-6 sm:p-10">
            <div className="max-w-2xl">
              <span className="label">UK market comparison</span>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-ink-brand sm:text-3xl">
                How Vince AI compares across UK sponsor software
              </h2>
              <p className="mt-3 text-[15px] leading-7 text-ink-muted">
                Many UK portals either cap total admin users or gate pricing behind £100+/month sales calls. Vince AI publishes clear pricing with unlimited admin seats.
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
                    <th className="px-5 py-3.5 label">Per-Seat / Budget Portals</th>
                    <th className="px-5 py-3.5 label">Legacy Quote-Only Suites</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-edge">
                  {[
                    [
                      "Entry pricing",
                      "From £29/mo ex-VAT (published)",
                      "£25–£75/mo, capped at 5–20 users",
                      "Typically £100+/mo or quote-only"
                    ],
                    [
                      "Admin & Key Personnel seats",
                      "Unlimited on every plan",
                      "Counted inside total user cap",
                      "Extra per-seat or advisory fees"
                    ],
                    [
                      "Peak headcount billing",
                      "Never — active workers only",
                      "Fixed tier limits",
                      "Annual band lock-ins"
                    ],
                    [
                      "HR + Sponsor shared record",
                      "Salary & absence checks synced",
                      "Separate tracking tabs",
                      "Often split across modules"
                    ],
                    [
                      "UK 4-nation working-day clock",
                      "Built in (EW / SCT / NI)",
                      "Manual calendar reminders",
                      "Generic date reminders"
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
              Pricing plans
            </span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Simple, Transparent UK Pricing
            </h2>
            <p className="mt-4 text-base leading-7 text-silver-light">
              Start with a 14-day free trial. Every plan includes unlimited admin users (prices exclude {vatRate}% UK VAT).
            </p>
          </div>

          <PricingCards dark />

          <p className="mt-8 text-center text-[13.5px] text-silver-brand">
            No setup fee · No exit charge · Data export available on request
          </p>
        </div>
      </section>

      {/* 9. Frequently Asked Questions + CTA Banner */}
      <section id="faq" className="mx-auto max-w-content px-5 py-20 sm:px-6 lg:py-28">
        <div className="grid gap-10 lg:grid-cols-[0.75fr_1.25fr]">
          <div>
            <span className="label">Frequently asked questions</span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-ink-brand sm:text-4xl">
              Clear answers before you start
            </h2>
            <p className="mt-4 text-base leading-7 text-ink-muted">
              Have a question about migrating your sponsor records or onboarding your team? Reach us directly at{" "}
              <a href="mailto:support@vinceai.co.uk" className="font-semibold text-ink-brand underline">
                support@vinceai.co.uk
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
                  People and AI, working together
                </span>
              </div>
              <h2 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-4xl">
                Ready to simplify your sponsor licence compliance?
              </h2>
              <p className="mt-3 max-w-[55ch] text-base leading-7 text-silver-light">
                Start your 14-day free trial and replace scattered spreadsheets with one calm, audit-ready workspace.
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
