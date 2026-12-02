import { pageContext } from "@/lib/page-auth";
import { Shell } from "@/components/Shell";
import { StatePill } from "@/components/StatePill";
import { TimesheetsWorkspace } from "@/components/TimesheetsWorkspace";
import { listWorkers } from "@/lib/queries";
import { isDemoDeployment } from "@/lib/env";
import { demoListTimesheets } from "@/lib/demo-store";

export const metadata = { title: "Timesheets" };
export const dynamic = "force-dynamic";

export default async function TimesheetsPage() {
  const { ctx, organisationName } = await pageContext();
  const workers = await listWorkers(ctx);
  const entries = isDemoDeployment() ? demoListTimesheets() : [];
  const totalHours = entries.reduce((sum, e) => sum + e.hours, 0);

  return (
    <Shell organisationName={organisationName} current="/timesheets">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="label mb-2">Workforce operations</p>
          <h1 className="text-2xl font-semibold tracking-tight">Timesheets</h1>
          <p className="mt-1 text-[13.5px] text-ink-muted">
            Monitor employee working hours alongside absence and sponsor compliance records.
          </p>
        </div>
        <StatePill state="info">Connected to employee record</StatePill>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="card p-5">
          <p className="label">Entries logged</p>
          <p className="mt-3 text-2xl font-semibold tabular">{entries.length}</p>
          <p className="mt-1 text-[12.5px] text-ink-muted">Current reporting cycle</p>
        </div>
        <div className="card p-5">
          <p className="label">Total hours</p>
          <p className="mt-3 text-2xl font-semibold tabular">{totalHours}h</p>
          <p className="mt-1 text-[12.5px] text-ink-muted">Recorded across team</p>
        </div>
        <div className="card p-5">
          <p className="label">Attendance flags</p>
          <p className="mt-3 text-2xl font-semibold tabular">0</p>
          <div className="mt-2">
            <StatePill state="ok">No unscheduled gaps</StatePill>
          </div>
        </div>
      </div>

      <TimesheetsWorkspace
        employees={workers.map((w) => ({ id: w.id, name: `${w.forename} ${w.surname}` }))}
        entries={entries}
      />
    </Shell>
  );
}
