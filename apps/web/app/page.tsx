import Link from "next/link";

export const metadata = { title: "Vince Workforce" };

const modules = [
  { name: "Vince Sponsor", detail: "UKVI licence duties, right to work and audit evidence.", tag: "Sponsor compliance" },
  { name: "Vince People", detail: "Employee records, absence, holiday and HR workflows.", tag: "People operations" },
  { name: "RegWatch", detail: "GOV.UK changes tracked, reviewed and ready for action.", tag: "Regulatory intelligence" }
];

export default function HomePage() {
  return (
    <main className="min-h-screen overflow-hidden bg-surface-alt">
      <header className="border-b border-edge bg-surface/90">
        <div className="max-w-content mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5" aria-label="Vince Workforce home">
            <span className="h-7 w-7 rounded-sm bg-ink text-surface grid place-items-center text-[11px] font-semibold">V</span>
            <span className="font-semibold tracking-tight">Vince Workforce</span>
          </Link>
          <nav className="flex items-center gap-5 text-[13px]" aria-label="Main navigation">
            <Link className="hidden sm:inline text-ink-muted hover:text-ink transition-colors" href="#platform">Platform</Link>
            <Link className="hidden sm:inline text-ink-muted hover:text-ink transition-colors" href="#workflow">How it works</Link>
            <Link className="text-ink-muted hover:text-ink transition-colors" href="/pricing">Pricing</Link>
            <Link className="btn-primary !px-3 !py-2" href="/signup?plan=bundle_complete">Start a trial</Link>
          </nav>
        </div>
      </header>

      <section className="max-w-content mx-auto px-6 pt-14 pb-16 md:pt-24 md:pb-24">
        <div className="grid lg:grid-cols-[1fr_0.92fr] gap-12 lg:gap-20 items-center">
          <div>
            <div className="inline-flex items-center gap-2 border border-edge-strong bg-surface rounded-pill px-3 py-1.5 text-[11px] text-ink-muted mb-6">
              <span className="h-1.5 w-1.5 rounded-full bg-state-ok" aria-hidden="true" />
              Built for UK workforce teams
            </div>
            <h1 className="max-w-[700px] text-4xl md:text-6xl leading-[1.05] font-semibold tracking-tight mb-6">
              One employee record. Every duty in view.
            </h1>
            <p className="max-w-[58ch] text-base md:text-lg leading-7 text-ink-muted mb-8">
              Vince Workforce connects sponsor compliance, people operations and regulatory change around the record that creates the work.
            </p>
            <div className="flex flex-wrap gap-3 mb-8">
              <Link className="btn-primary !px-4 !py-2.5" href="/signup?plan=bundle_complete">Start a 14-day trial</Link>
              <Link className="btn !px-4 !py-2.5" href="/pricing">See transparent pricing</Link>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-2 text-[12px] text-ink-muted">
              <span>One shared employee record</span>
              <span>·</span>
              <span>Working-day deadlines</span>
              <span>·</span>
              <span>Evidence ready</span>
            </div>
          </div>

          <div className="relative">
            <div className="absolute -inset-8 bg-surface opacity-70 blur-3xl" aria-hidden="true" />
            <div className="relative bg-surface border border-edge-strong rounded-lg shadow-lg overflow-hidden">
              <div className="border-b border-edge px-5 py-4 flex items-center justify-between">
                <div>
                  <p className="label mb-1">Compliance workspace</p>
                  <p className="font-semibold text-[13px]">Northstar Hospitality Ltd</p>
                </div>
                <span className="pill-ok"><span aria-hidden="true">✓</span> In good standing</span>
              </div>
              <div className="p-5">
                <div className="grid grid-cols-3 gap-2 mb-5">
                  <div className="bg-surface-alt rounded-md p-3"><p className="label mb-2">Employees</p><p className="text-xl font-semibold tabular">126</p></div>
                  <div className="bg-surface-alt rounded-md p-3"><p className="label mb-2">Sponsored</p><p className="text-xl font-semibold tabular">18</p></div>
                  <div className="bg-state-warnBg rounded-md p-3"><p className="label mb-2 text-state-warn">Due soon</p><p className="text-xl font-semibold tabular text-state-warn">03</p></div>
                </div>
                <div className="flex items-center justify-between mb-3">
                  <p className="text-[13px] font-semibold">Open obligations</p>
                  <span className="text-[11px] text-ink-muted">As at 4 Sep 2026</span>
                </div>
                <div className="space-y-2">
                  <div className="border border-edge rounded-md px-3 py-3 flex items-center gap-3">
                    <span className="h-7 w-7 rounded-full bg-state-warnBg text-state-warn grid place-items-center text-[12px]" aria-hidden="true">!</span>
                    <div className="min-w-0 flex-1"><p className="text-[12px] font-medium truncate">Salary change needs review</p><p className="text-[11px] text-ink-muted">Sponsor report · working day 7 of 10</p></div>
                    <span className="text-[11px] font-medium text-state-warn">Due soon</span>
                  </div>
                  <div className="border border-edge rounded-md px-3 py-3 flex items-center gap-3">
                    <span className="h-7 w-7 rounded-full bg-state-infoBg text-state-info grid place-items-center text-[12px]" aria-hidden="true">i</span>
                    <div className="min-w-0 flex-1"><p className="text-[12px] font-medium truncate">Right to work follow-up</p><p className="text-[11px] text-ink-muted">Evidence requested · A. Patel</p></div>
                    <span className="text-[11px] font-medium text-state-info">Open</span>
                  </div>
                  <div className="border border-edge rounded-md px-3 py-3 flex items-center gap-3">
                    <span className="h-7 w-7 rounded-full bg-state-okBg text-state-ok grid place-items-center text-[12px]" aria-hidden="true">✓</span>
                    <div className="min-w-0 flex-1"><p className="text-[12px] font-medium truncate">Policy review completed</p><p className="text-[11px] text-ink-muted">People · handbook v3.2</p></div>
                    <span className="text-[11px] font-medium text-state-ok">Done</span>
                  </div>
                </div>
              </div>
              <div className="bg-surface-dark text-surface px-5 py-3 flex justify-between items-center text-[11px]">
                <span>Activity is recorded automatically</span><span className="font-mono text-silver">AUDIT LOG · 004821</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-edge bg-surface" aria-label="Platform benefits">
        <div className="max-w-content mx-auto px-6 py-5 grid sm:grid-cols-3 gap-5 text-[12px]">
          <div><p className="font-semibold mb-1">Designed around the employee</p><p className="text-ink-muted">Enter a fact once. Surface every obligation it creates.</p></div>
          <div><p className="font-semibold mb-1">Prepared, not overpromised</p><p className="text-ink-muted">Build evidence and reminders without claiming to submit to government.</p></div>
          <div><p className="font-semibold mb-1">Clear ownership</p><p className="text-ink-muted">Every duty has a status, source, owner and next action.</p></div>
        </div>
      </section>

      <section id="platform" className="max-w-content mx-auto px-6 py-20 md:py-24">
        <div className="max-w-[620px] mb-10"><p className="label mb-3">One platform, three lenses</p><h2 className="text-3xl md:text-4xl font-semibold tracking-tight mb-4">The work stays connected as your team grows.</h2><p className="text-ink-muted leading-6">Stop translating changes between spreadsheets, inboxes and separate systems. Vince keeps the source record and the resulting duties together.</p></div>
        <div className="grid md:grid-cols-3 gap-4">
          {modules.map((module, index) => (
            <article key={module.name} className="border-t-2 border-ink pt-5">
              <p className="label mb-6">0{index + 1} / {module.tag}</p>
              <h3 className="text-lg font-semibold mb-2">{module.name}</h3>
              <p className="text-[13px] leading-6 text-ink-muted">{module.detail}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="workflow" className="bg-surface-dark text-surface">
        <div className="max-w-content mx-auto px-6 py-20 md:py-24 grid md:grid-cols-[0.8fr_1.2fr] gap-12 items-start">
          <div><p className="label text-silver mb-3">How it works</p><h2 className="text-3xl md:text-4xl font-semibold tracking-tight mb-4">A change enters once. The work becomes visible.</h2><p className="text-silver leading-6">Vince turns an employee change into a clear chain of tasks, deadlines and evidence for the people who need to act.</p></div>
          <ol className="space-y-0">
            <li className="border-t border-white/20 py-5 flex gap-5"><span className="font-mono text-silver text-[12px]">01</span><div><h3 className="font-semibold mb-1">Record the change</h3><p className="text-[13px] text-silver">Update the employee record once, with the source and effective date.</p></div></li>
            <li className="border-t border-white/20 py-5 flex gap-5"><span className="font-mono text-silver text-[12px]">02</span><div><h3 className="font-semibold mb-1">See what it creates</h3><p className="text-[13px] text-silver">Sponsor, People and RegWatch duties appear with owners and working-day deadlines.</p></div></li>
            <li className="border-y border-white/20 py-5 flex gap-5"><span className="font-mono text-silver text-[12px]">03</span><div><h3 className="font-semibold mb-1">Prepare and evidence</h3><p className="text-[13px] text-silver">Keep the decision trail, supporting documents and approval history together.</p></div></li>
          </ol>
        </div>
      </section>

      <section className="max-w-content mx-auto px-6 py-16 md:py-20">
        <div className="border border-edge-strong bg-surface rounded-lg p-7 md:p-10 flex flex-col md:flex-row md:items-center justify-between gap-7">
          <div><p className="label mb-3">Make compliance easier to run</p><h2 className="text-2xl md:text-3xl font-semibold tracking-tight mb-2">See the full workforce picture.</h2><p className="text-[13px] text-ink-muted">Start with the module you need. Add the rest when your operating model is ready.</p></div>
          <div className="flex flex-wrap gap-3 shrink-0"><Link className="btn-primary !px-4 !py-2.5" href="/signup?plan=bundle_complete">Start a trial</Link><Link className="btn !px-4 !py-2.5" href="/pricing">View pricing</Link></div>
        </div>
      </section>

      <footer className="border-t border-edge bg-surface px-6 py-6"><div className="max-w-content mx-auto flex flex-col sm:flex-row gap-2 justify-between text-[11px] text-ink-muted"><span>© 2026 Vince AI Ltd</span><span>UK workforce compliance · evidence-led by design</span></div></footer>
    </main>
  );
}