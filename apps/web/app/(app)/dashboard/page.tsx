import { Shell } from "@/components/Shell";
import { StatePill } from "@/components/StatePill";
import { pageContext } from "@/lib/page-auth";
import { listOpenObligations, listWorkers } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { ctx, organisationName } = await pageContext();
  const [workers, obligations] = await Promise.all([listWorkers(ctx), listOpenObligations(ctx)]);
  const sponsored = workers.filter((worker) => worker.sponsoredWorker).length;
  const rtwDue = workers.filter((worker) => worker.rtw?.followUpDueOn).length;
  const cosDue = workers.filter((worker) => worker.sponsoredWorker).filter((worker) => worker.sponsoredWorker!.permissionExpiresOn <= new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)).length;
  const stats = [
    { label: "Employees", value: workers.filter((worker) => worker.status === "active").length, state: "ok" as const, status: "Total active" },
    { label: "Sponsored employees", value: sponsored, state: "info" as const, status: "Total sponsored" },
    { label: "Passport / document expiry", value: 0, state: "critical" as const, status: "Tracked in employee records" },
    { label: "Visa expiry", value: cosDue, state: "warn" as const, status: "Within 1 year" },
    { label: "Open duties", value: obligations.length, state: obligations.length ? "warn" as const : "ok" as const, status: obligations.length ? "Requires review" : "Nothing outstanding" },
    { label: "RTW follow-ups", value: rtwDue, state: rtwDue ? "critical" as const : "ok" as const, status: rtwDue ? "Follow-up required" : "No follow-ups" }
  ];
  return (
    <Shell organisationName={organisationName} current="/dashboard">
      <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-[28px] font-bold tracking-[-0.05em]">Dashboard</h1>
          <p className="mt-1 text-[13px] text-ink-muted">Compliance overview for the demo workforce.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="rounded-full border border-edge bg-surface px-3 py-1.5 text-[12px] text-ink-muted">This month</div>
          <button className="btn-primary" disabled title="Report export is unavailable in the public demo">Export report</button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {stats.map((stat) => (
          <div key={stat.label} className="card p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="label">{stat.label}</div>
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-state-infoBg text-state-info">
                <span className="text-[14px] font-semibold">•</span>
              </div>
            </div>
            <div className="mt-4 text-[32px] font-bold tracking-[-0.06em]">{stat.value}</div>
            <div className="mt-2">
              <StatePill state={stat.state}>{stat.status}</StatePill>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.3fr_0.7fr]">
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold">Compliance tasks</h2>
            <StatePill state="info">Sample data</StatePill>
          </div>
          <div className="space-y-3">
            {obligations.slice(0, 4).map((task) => (
              <div key={task.title} className="flex items-center justify-between rounded-md border border-edge bg-surface-sunk p-3">
                <div>
                  <p className="font-medium">{task.title}</p>
                  <p className="text-[12px] text-ink-muted">{task.detail}</p>
                </div>
                <StatePill state={task.workingDaysLeft !== null && task.workingDaysLeft < 0 ? "critical" : "warn"}>
                  {task.workingDaysLeft === null ? "Scheduled" : `${task.workingDaysLeft} working days`}
                </StatePill>
              </div>
            ))}
            {obligations.length === 0 ? <p className="p-6 text-center text-[13px] text-ink-muted">No open compliance duties.</p> : null}
          </div>
        </div>

        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold">Leave summary</h2>
            <StatePill state="ok">This month</StatePill>
          </div>
          <div className="space-y-3">
            <p className="text-[13px] text-ink-muted">Leave requests will appear here once leave tracking is enabled for this organisation.</p>
            <a className="btn mt-2" href="/leave">Open leave management</a>
          </div>
        </div>
      </div>
    </Shell>
  );
}
