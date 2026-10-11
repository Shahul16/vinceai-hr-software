import { Shell } from "@/components/Shell";
import { StatePill } from "@/components/StatePill";

const stats = [
  { label: "Employees", value: "1", accent: "info" },
  { label: "Sponsored employees", value: "1", accent: "warn" },
  { label: "Passport expiry", value: "0", accent: "critical" },
  { label: "Visa expiry", value: "0", accent: "info" },
  { label: "COS expiry", value: "1", accent: "warn" },
  { label: "RTW expiry", value: "0", accent: "critical" }
] as const;

const recentTasks = [
  { title: "RTW follow-up", due: "Due today", state: "critical" as const },
  { title: "Visa renewal", due: "3 days", state: "warn" as const },
  { title: "CoS review", due: "On track", state: "ok" as const }
];

const leaveRows = [
  { employee: "CHANDRAKUMAR KONDAPPA NAIKER", type: "Annual leave", days: "7", date: "01 Oct 2026" },
  { employee: "CHANDRAKUMAR KONDAPPA NAIKER", type: "Sick leave", days: "2", date: "12 Oct 2026" }
];

export default function DashboardPage() {
  return (
    <Shell organisationName="VinceAI Workforce" current="/dashboard">
      <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-[28px] font-bold tracking-[-0.05em]">Dashboard</h1>
          <p className="mt-1 text-[13px] text-ink-muted">Live compliance overview for the workforce.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="rounded-full border border-edge bg-surface px-3 py-1.5 text-[12px] text-ink-muted">This month</div>
          <button className="btn-primary">Export report</button>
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
              {stat.label === "Employees" ? <StatePill state="ok">Total active</StatePill> : null}
              {stat.label === "Sponsored employees" ? <StatePill state="info">Total sponsored</StatePill> : null}
              {stat.label === "Passport expiry" ? <StatePill state="critical">1 year & below</StatePill> : null}
              {stat.label === "Visa expiry" ? <StatePill state="warn">1 year & below</StatePill> : null}
              {stat.label === "COS expiry" ? <StatePill state="warn">1 year & below</StatePill> : null}
              {stat.label === "RTW expiry" ? <StatePill state="critical">1 year & below</StatePill> : null}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.3fr_0.7fr]">
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold">Compliance tasks</h2>
            <StatePill state="info">Live</StatePill>
          </div>
          <div className="space-y-3">
            {recentTasks.map((task) => (
              <div key={task.title} className="flex items-center justify-between rounded-md border border-edge bg-surface-sunk p-3">
                <div>
                  <p className="font-medium">{task.title}</p>
                  <p className="text-[12px] text-ink-muted">Automated reminder</p>
                </div>
                <StatePill state={task.state}>{task.due}</StatePill>
              </div>
            ))}
          </div>
        </div>

        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold">Leave summary</h2>
            <StatePill state="ok">This month</StatePill>
          </div>
          <div className="space-y-3">
            {leaveRows.map((row) => (
              <div key={`${row.employee}-${row.date}`} className="rounded-md border border-edge bg-surface-sunk p-3">
                <p className="font-medium text-[12.5px]">{row.employee}</p>
                <div className="mt-2 flex items-center justify-between text-[12px] text-ink-muted">
                  <span>{row.type}</span>
                  <span>{row.days} days</span>
                </div>
                <p className="mt-2 font-mono text-[11px] text-ink-muted">{row.date}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Shell>
  );
}
