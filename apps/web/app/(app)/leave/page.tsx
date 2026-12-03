import { pageContext } from "@/lib/page-auth";
import { Shell } from "@/components/Shell";
import { StatePill } from "@/components/StatePill";
import { LeaveWorkspace } from "@/components/LeaveWorkspace";
import { listLeaveRequests, listWorkers } from "@/lib/queries";

export const metadata = { title: "Leave" };
export const dynamic = "force-dynamic";

export default async function LeavePage() {
  const { ctx, organisationName, licenceNumber } = await pageContext();
  const [workers, leaves] = await Promise.all([listWorkers(ctx), listLeaveRequests(ctx)]);
  const pendingCount = leaves.filter((l) => l.status === "pending").length;
  const approvedDays = leaves
    .filter((l) => l.status === "approved")
    .reduce((sum, l) => sum + l.workingDays, 0);

  return (
    <Shell organisationName={organisationName} licenceNumber={licenceNumber} current="/leave">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="label mb-2">Workforce operations</p>
          <h1 className="text-2xl font-semibold tracking-tight">Leave &amp; Absence</h1>
          <p className="mt-1 text-[13.5px] text-ink-muted">
            Track annual leave, sickness, and unauthorised absences with UKVI 10-consecutive-working-day threshold monitoring.
          </p>
        </div>
        <StatePill state={pendingCount > 0 ? "warn" : "ok"}>
          {pendingCount > 0 ? `${pendingCount} pending review` : "Nothing to approve"}
        </StatePill>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="card p-5">
          <p className="label">Policy</p>
          <p className="mt-3 font-semibold text-ink-brand">Default annual leave</p>
          <p className="mt-1 text-[12.5px] text-ink-muted">Organisation holiday entitlement</p>
        </div>
        <div className="card p-5">
          <p className="label">Pending requests</p>
          <p className="mt-3 text-2xl font-semibold tabular">{pendingCount}</p>
          <div className="mt-2">
            <StatePill state={pendingCount > 0 ? "warn" : "ok"}>
              {pendingCount > 0 ? "Action needed" : "All clear"}
            </StatePill>
          </div>
        </div>
        <div className="card p-5">
          <p className="label">Approved days</p>
          <p className="mt-3 text-2xl font-semibold tabular">{approvedDays}</p>
          <p className="mt-1 text-[12.5px] text-ink-muted">Logged across active records</p>
        </div>
      </div>

      <LeaveWorkspace
        employees={workers.map((w) => ({ id: w.id, name: `${w.forename} ${w.surname}` }))}
        leaves={leaves}
      />
    </Shell>
  );
}
