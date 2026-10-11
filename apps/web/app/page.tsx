const navItems = [
  { label: "About", href: "#about" },
  { label: "Features", href: "#features" },
  { label: "Pricing", href: "#pricing" },
  { label: "FAQ", href: "#faq" }
];

const featureCards = [
  {
    title: "One employee record",
    description:
      "Keep personal details, right-to-work checks, documents and job data in one source of truth for every compliance duty.",
    accent: "bg-violet-100 text-violet-700"
  },
  {
    title: "Automated duty tracking",
    description:
      "Receive working-day alerts before visa, passport, RTW and CoS deadlines expire so nothing slips through the gaps.",
    accent: "bg-sky-100 text-sky-700"
  },
  {
    title: "Sponsor-first workflows",
    description:
      "Support onboarding, document collection, verification and sponsor reporting through a simple, auditable process.",
    accent: "bg-emerald-100 text-emerald-700"
  },
  {
    title: "Payroll-ready data",
    description:
      "Report the same employee record to HR, sponsor compliance and payroll without duplicating the employee record in separate tools.",
    accent: "bg-amber-100 text-amber-700"
  }
];

const moduleCards = [
  {
    name: "Vince Sponsor",
    title: "UKVI compliance",
    description: "Track funded workers, duties, CoS changes, document expiry and sponsor reporting obligations in one place.",
    badge: "Sponsor"
  },
  {
    name: "Vince People",
    title: "HR operations",
    description: "Manage onboarding, leave, tasks, policies and employee records with a clear compliance view.",
    badge: "People"
  },
  {
    name: "Vince Payroll",
    title: "Payroll readiness",
    description: "Prepare payroll-ready employee data, payslips and working-time reporting for a future-ready workforce engine.",
    badge: "Payroll"
  }
];

const steps = [
  "Register your organisation",
  "Add employees and documents",
  "Run right-to-work and compliance checks",
  "Automate alerts and reporting duties"
];

const plans = [
  {
    name: "Bronze",
    price: "£25",
    subtitle: "Starter compliance",
    users: "5 users",
    features: ["Unlimited file uploads", "All basic modules", "Instant chat support"],
    highlight: false
  },
  {
    name: "Silver",
    price: "£50",
    subtitle: "Growing teams",
    users: "10 users",
    features: ["Unlimited file uploads", "All basic modules", "Instant chat support"],
    highlight: true
  },
  {
    name: "Gold",
    price: "£75",
    subtitle: "Scale with confidence",
    users: "20 users",
    features: ["Unlimited file uploads", "All basic modules", "Instant chat support"],
    highlight: false
  }
];

const testimonials = [
  {
    quote:
      "Very good service and very helpful. Easy to contact. Excellent HR system for UK-based sponsors.",
    author: "Vithunan Ragulan",
    role: "CEO"
  },
  {
    quote:
      "We now have a clear view of our employee lifecycle and compliance milestones without duplicating records across tools.",
    author: "Mohammed Amil Kolsawala",
    role: "Immigration Lawyer"
  },
  {
    quote:
      "The system is easy to use and the alerts help our team prevent compliance issues before they become costly problems.",
    author: "Feroz Shaik",
    role: "Director"
  }
];

export default function HomePage() {
  return (
    <main className="bg-[#f4f5f7] text-slate-900">
      <header className="bg-gradient-to-r from-[#2D0A5B] via-[#4A1E77] to-[#1F1A51] text-white">
        <div className="mx-auto max-w-[1200px] px-6 py-5">
          <nav className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/20">
                <span className="text-lg font-black tracking-tight">V</span>
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-violet-200">VINCEAI</div>
                <div className="text-[10px] uppercase tracking-[0.22em] text-slate-300">Workforce</div>
              </div>
            </div>

            <div className="hidden items-center gap-8 text-sm text-slate-200 md:flex">
              {navItems.map((item) => (
                <a key={item.label} href={item.href} className="transition hover:text-white">
                  {item.label}
                </a>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <a href="/login" className="hidden rounded-full px-4 py-2 text-sm font-medium text-white/90 transition hover:text-white md:inline-flex">
                Login
              </a>
              <a
                href="/pricing"
                className="inline-flex items-center justify-center rounded-full bg-blue-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-900/30 transition hover:bg-blue-400"
              >
                Register Now
              </a>
            </div>
          </nav>
        </div>
      </header>

      <section className="bg-gradient-to-r from-[#2D0A5B] via-[#4A1E77] to-[#1F1A51] text-white">
        <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-6 py-16 md:grid-cols-[1.15fr_0.85fr] md:py-20">
          <div>
            <span className="inline-flex items-center rounded-full border border-white/20 bg-white/5 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.17em] text-violet-100">
              HR + Sponsor compliance
            </span>
            <h1 className="mt-6 max-w-[650px] text-4xl font-black tracking-[-0.06em] sm:text-5xl lg:text-6xl">
              One platform for people, compliance and payroll-ready operations.
            </h1>
            <p className="mt-5 max-w-[620px] text-base leading-7 text-slate-200 md:text-lg">
              VinceAI brings workforce records, sponsorship duties, right-to-work tracking, leave, payslips and employee operations into a single secure system built for modern UK employers.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a href="/pricing" className="inline-flex items-center justify-center rounded-full bg-white px-6 py-3 text-sm font-semibold text-violet-900 transition hover:bg-slate-100">
                Start free trial
              </a>
              <a href="#features" className="inline-flex items-center justify-center rounded-full border border-white/25 bg-white/5 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10">
                Explore features
              </a>
            </div>

            <div className="mt-10 grid max-w-[560px] grid-cols-3 gap-4 text-left">
              {[
                ["300+", "Satisfied customers"],
                ["5+", "Immigration advisors"],
                ["24x7", "Access anywhere"]
              ].map(([value, label]) => (
                <div key={label} className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
                  <div className="text-2xl font-black text-white">{value}</div>
                  <div className="mt-1 text-xs uppercase tracking-[0.12em] text-slate-300">{label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="relative">
            <div className="rounded-[32px] border border-white/10 bg-white/5 p-5 shadow-[0_30px_70px_rgba(8,9,20,0.35)] backdrop-blur-sm">
              <div className="rounded-[24px] bg-[#F4F5F7] p-4 text-slate-900">
                <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                  <div>
                    <div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">Overview</div>
                    <div className="mt-2 text-2xl font-black tracking-[-0.04em]">Dashboard</div>
                  </div>
                  <div className="rounded-full bg-violet-100 px-2.5 py-1 text-xs font-semibold text-violet-700">Live</div>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {[
                    ["Employees", "1"],
                    ["Sponsored", "1"],
                    ["Visa expiry", "0"],
                    ["RTW expiry", "0"]
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4">
                      <div className="text-[11px] uppercase tracking-[0.17em] text-slate-500">{label}</div>
                      <div className="mt-3 text-3xl font-black tracking-[-0.05em]">{value}</div>
                    </div>
                  ))}
                </div>

                <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-semibold text-slate-800">Compliance tasks</div>
                    <div className="rounded-full bg-amber-100 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-amber-700">
                      3 due
                    </div>
                  </div>
                  <div className="mt-4 space-y-3 text-sm text-slate-700">
                    <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
                      <span>RTW follow-up</span>
                      <span className="font-semibold text-orange-600">Due today</span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
                      <span>Visa renewal</span>
                      <span className="font-semibold text-violet-600">3 days</span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
                      <span>CoS change review</span>
                      <span className="font-semibold text-emerald-600">On track</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="about" className="mx-auto max-w-[1200px] px-6 py-20">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-violet-700">What is VinceAI?</p>
          <h2 className="mt-4 text-3xl font-black tracking-[-0.05em] text-slate-900 sm:text-4xl">
            Built to manage sponsored employees without the spreadsheet chaos.
          </h2>
          <p className="mt-5 text-lg leading-8 text-slate-600">
            VinceAI helps businesses manage the employee lifecycle from onboarding to offboarding, maintain records, track key dates and keep sponsor compliance simple and auditable.
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          {featureCards.map((feature) => (
            <div key={feature.title} className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
              <div className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl ${feature.accent}`}>
                <span className="text-lg font-bold">✓</span>
              </div>
              <h3 className="mt-5 text-xl font-bold tracking-[-0.04em] text-slate-900">{feature.title}</h3>
              <p className="mt-3 text-sm leading-6 text-slate-600">{feature.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="features" className="bg-slate-950 py-20 text-white">
        <div className="mx-auto max-w-[1200px] px-6">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-violet-300">Platform features</p>
            <h2 className="mt-4 text-3xl font-black tracking-[-0.05em] sm:text-4xl">Built for the full workforce lifecycle.</h2>
          </div>

          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {moduleCards.map((module) => (
              <div key={module.name} className="rounded-[28px] border border-white/10 bg-white/5 p-6 backdrop-blur-sm">
                <span className="inline-flex rounded-full bg-violet-500/15 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-violet-200">
                  {module.badge}
                </span>
                <h3 className="mt-5 text-2xl font-bold tracking-[-0.04em]">{module.name}</h3>
                <p className="mt-2 text-sm font-medium text-slate-300">{module.title}</p>
                <p className="mt-4 text-sm leading-6 text-slate-300">{module.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-6 py-20">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-violet-700">How it works</p>
            <h2 className="mt-4 text-3xl font-black tracking-[-0.05em] text-slate-900 sm:text-4xl">
              Step-by-step onboarding, tracking and compliance monitoring.
            </h2>
            <div className="mt-8 space-y-4">
              {steps.map((step, index) => (
                <div key={step} className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-100 font-bold text-violet-700">
                    {index + 1}
                  </div>
                  <div className="text-base font-medium text-slate-800">{step}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-[0_24px_60px_rgba(15,23,42,0.08)]">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl bg-violet-50 p-5">
                <div className="text-[11px] uppercase tracking-[0.18em] text-violet-700">Onboard</div>
                <div className="mt-4 text-xl font-black tracking-[-0.04em] text-slate-900">Collect documents</div>
                <p className="mt-3 text-sm leading-6 text-slate-600">Gather mandatory information in one place and keep all supporting evidence attached to the employee record.</p>
              </div>
              <div className="rounded-2xl bg-sky-50 p-5">
                <div className="text-[11px] uppercase tracking-[0.18em] text-sky-700">Verify</div>
                <div className="mt-4 text-xl font-black tracking-[-0.04em] text-slate-900">Right-to-work checks</div>
                <p className="mt-3 text-sm leading-6 text-slate-600">Record outcomes, flag reminders and keep compliance evidence available for future review.</p>
              </div>
              <div className="rounded-2xl bg-emerald-50 p-5 md:col-span-2">
                <div className="text-[11px] uppercase tracking-[0.18em] text-emerald-700">Monitoring</div>
                <div className="mt-4 text-xl font-black tracking-[-0.04em] text-slate-900">Stay ahead of key dates</div>
                <p className="mt-3 text-sm leading-6 text-slate-600">Get alerts on visa, passport, RTW and CoS expiry so staff can act before a deadline becomes a compliance risk.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="pricing" className="bg-gradient-to-r from-[#2D0A5B] via-[#3F1E70] to-[#1F1A51] py-20 text-white">
        <div className="mx-auto max-w-[1200px] px-6">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-violet-200">Simple pricing</p>
            <h2 className="mt-4 text-3xl font-black tracking-[-0.05em] sm:text-4xl">Plans designed for growing organisations.</h2>
          </div>

          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {plans.map((plan) => (
              <div
                key={plan.name}
                className={`rounded-[30px] border p-6 ${
                  plan.highlight
                    ? "border-violet-300 bg-white text-slate-900 shadow-[0_30px_80px_rgba(76,58,148,0.35)]"
                    : "border-white/10 bg-white/5 text-white"
                }`}
              >
                <div className={`inline-flex rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] ${plan.highlight ? "bg-violet-100 text-violet-700" : "bg-white/10 text-violet-100"}`}>
                  {plan.name}
                </div>
                <div className="mt-7 flex items-end gap-2">
                  <span className="text-5xl font-black tracking-[-0.06em]">{plan.price}</span>
                  <span className={`text-sm ${plan.highlight ? "text-slate-500" : "text-slate-300"}`}>/ month</span>
                </div>
                <div className={`mt-2 text-sm ${plan.highlight ? "text-slate-500" : "text-slate-300"}`}>{plan.subtitle}</div>

                <div className="mt-6 space-y-3">
                  {plan.features.map((feature) => (
                    <div key={feature} className={`flex items-center gap-3 ${plan.highlight ? "text-slate-700" : "text-slate-200"}`}>
                      <span className={`inline-block h-2.5 w-2.5 rounded-full ${plan.highlight ? "bg-violet-500" : "bg-violet-300"}`} />
                      <span>{feature}</span>
                    </div>
                  ))}
                </div>

                <div className={`mt-6 border-t pt-5 text-sm ${plan.highlight ? "border-slate-200 text-slate-600" : "border-white/10 text-slate-200"}`}>
                  {plan.users}
                </div>

                <a
                  href="/pricing"
                  className={`mt-8 inline-flex w-full items-center justify-center rounded-full px-5 py-3 text-sm font-semibold transition ${
                    plan.highlight ? "bg-violet-600 text-white hover:bg-violet-500" : "bg-white/10 text-white hover:bg-white/15"
                  }`}
                >
                  Get Started
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" className="mx-auto max-w-[1200px] px-6 py-20">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-violet-700">Testimonials</p>
          <h2 className="mt-4 text-3xl font-black tracking-[-0.05em] text-slate-900 sm:text-4xl">Trusted by employers monitoring real compliance risk.</h2>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {testimonials.map((item) => (
            <div key={item.author} className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
              <div className="text-lg leading-8 text-slate-700">“{item.quote}”</div>
              <div className="mt-6 border-t border-slate-200 pt-4">
                <div className="font-bold text-slate-900">{item.author}</div>
                <div className="text-sm text-slate-500">{item.role}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-6 pb-20">
        <div className="rounded-[32px] bg-gradient-to-r from-violet-600 via-violet-700 to-indigo-700 p-10 text-center text-white shadow-[0_30px_80px_rgba(89,72,183,0.35)]">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-violet-100">Ready to go live</p>
          <h2 className="mt-4 text-3xl font-black tracking-[-0.05em] sm:text-4xl">Build a compliant workforce with less admin and more certainty.</h2>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <a href="/login" className="inline-flex items-center justify-center rounded-full bg-white px-6 py-3 text-sm font-semibold text-violet-900 transition hover:bg-slate-100">
              Sign in
            </a>
            <a href="/pricing" className="inline-flex items-center justify-center rounded-full border border-white/25 bg-white/5 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10">
              View plans
            </a>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-6 py-8 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="text-lg font-black tracking-[-0.04em] text-slate-900">VinceAI</div>
            <div className="mt-2 text-sm text-slate-500">© 2026 VinceAI. All rights reserved.</div>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-sm text-slate-600">
            <a href="#about" className="transition hover:text-slate-900">About</a>
            <a href="#features" className="transition hover:text-slate-900">Features</a>
            <a href="#pricing" className="transition hover:text-slate-900">Pricing</a>
            <a href="#faq" className="transition hover:text-slate-900">FAQ</a>
          </div>
        </div>
      </footer>
    </main>
  );
}
