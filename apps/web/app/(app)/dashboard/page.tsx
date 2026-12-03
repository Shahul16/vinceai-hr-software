import Link from "next/link";
import { Shell } from "@/components/Shell";
import { StatePill } from "@/components/StatePill";
import { pageContext } from "@/lib/page-auth";
import { listOpenObligations, listWorkers } from "@/lib/queries";

export const metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { ctx, organisationName, licenceNumber } = await pageContext();
  const [workers, obligations] = await Promise.all([listWorkers(ctx), listOpenObligations(ctx)]);
  const activeCount = workers.filter((worker) => worker.status === "active").length;
  const sponsoredCount = workers.filter((worker) => worker.sponsoredWorker).length;
  const rtwDueCount = workers.filter((worker) => worker.rtw?.followUpDueOn).length;
  const visaExpiringCount = workers
    .filter((worker) => worker.sponsoredWorker)
    .filter(
      (worker) =>
        worker.sponsoredWorker!.permissionExpiresOn <=
        new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
    ).length;

  const stats = [
    {
      label: "Active employees",
      value: activeCount,
      state: "ok" as const,
      status: "Shared records"
    },
    {
      label: "Sponsored workers",
      value: sponsoredCount,
      state: "info" as const,
      status: visaExpiringCount > 0 ? `${visaExpiringCount} expiring within 1 year` : "All visas current"
    },
    {
      label: "Open reporting duties",
      value: obligations.length,
      state: obligations.length > 0 ? ("warn" as const) : ("ok" as const),
      status: obligations.length > 0 ? "Requires review" : "Nothing outstanding"
    },
    {
      label: "RTW follow-ups",
      value: rtwDueCount,
      state: rtwDueCount > 0 ? ("critical" as const) : ("ok" as const),
      status: rtwDueCount > 0 ? "Follow-up required" : "No follow-ups due"
    }
  ];

  return (
    <Shell organisationName={organisationName} licenceNumber={licenceNumber} current="/dashboard">
      <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <span className="label">Overview</span>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink-brand sm:text-[28px]">
            Dashboard
          </h1>
          <p className="mt-1 text-[13.5px] text-ink-muted">
            Shared compliance overview across employee records, sponsorship and right-to-work.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a className="btn" href="/api/audit-pack?format=csv">
            Appendix D CSV
          </a>
          <Link className="btn" href="/workers">
            Sponsor workers
          </Link>
          <Link className="btn-primary" href="/duties">
            Review open duties
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="card p-5 transition hover:border-edge-strong">
            <div className="label">{stat.label}</div>
            <div className="mt-3 text-3xl font-extrabold tracking-tight text-ink-brand tabular">
              {stat.value}
            </div>
            <div className="mt-3">
              <StatePill state={stat.state}>{stat.status}</StatePill>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.3fr_0.7fr]">
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[15px] font-bold tracking-tight text-ink-brand">Open compliance duties</h2>
            <Link href="/duties" className="text-[12.5px] font-medium text-ink-brand hover:underline">
              View all duties →
            </Link>
          </div>
          <div className="space-y-3">
            {obligations.slice(0, 4).map((task) => (
              <div
                key={task.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-edge bg-surface-sunk p-3.5"
              >
                <div>
                  <p className="font-semibold text-ink-brand">{task.title}</p>
                  <p className="text-[12.5px] text-ink-muted">{task.detail}</p>
                </div>
                <StatePill
                  state={task.workingDaysLeft !== null && task.workingDaysLeft < 0 ? "critical" : "warn"}
                >
                  {task.workingDaysLeft === null
                    ? "Scheduled"
                    : `${task.workingDaysLeft} working days`}
                </StatePill>
              </div>
            ))}
            {obligations.length === 0 ? (
              <p className="p-6 text-center text-[13.5px] text-ink-muted">No open compliance duties.</p>
            ) : null}
          </div>
        </div>

        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[15px] font-bold tracking-tight text-ink-brand">Workforce actions</h2>
            <StatePill state="info">Quick links</StatePill>
          </div>
          <div className="space-y-2.5 text-[13.5px]">
            <p className="leading-6 text-ink-muted">
              Add staff, configure your UK nation bank-holiday calendar and Sponsor Licence, or export an inspection pack.
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              <Link className="btn" href="/employees">
                Employees
              </Link>
              <Link className="btn" href="/leave">
                Leave
              </Link>
              <Link className="btn" href="/timesheets">
                Timesheets
              </Link>
              <Link className="btn" href="/settings">
                Settings
              </Link>
            </div>
          </div>
        </div>
      </div>
    </Shell>
  );
}
