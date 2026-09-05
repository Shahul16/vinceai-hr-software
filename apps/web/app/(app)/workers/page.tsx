import { redirect } from "next/navigation";
import { formatMoney, type Pence } from "@vw/core";
import { currentContext, organisationOf } from "@/lib/auth-context";
import { listWorkers } from "@/lib/queries";
import { Shell } from "@/components/Shell";
import { StatePill } from "@/components/StatePill";

export const metadata = { title: "Workers — Vince Workforce" };
export const dynamic = "force-dynamic";

export default async function WorkersPage() {
  const auth = await currentContext();
  if (!auth.ok) redirect(auth.failure.kind === "mfa_required" ? "/login?mfa=1" : "/login");

  const [org, workers] = await Promise.all([organisationOf(auth.ctx), listWorkers(auth.ctx)]);

  return (
    <Shell organisationName={org?.name ?? "—"} current="/workers">
      <div className="mb-5">
        <h1 className="text-xl font-semibold tracking-tight mb-1">Workers</h1>
        <p className="text-[13px] text-ink-muted max-w-[70ch]">
          Salary is shown against the Certificate of Sponsorship figure, because divergence between
          the two is itself a reportable change — and it is only visible to a system holding both records.
        </p>
      </div>

      {workers.length === 0 ? (
        <div className="card p-10 text-center">
          <p className="font-semibold mb-1">No workers yet</p>
          <p className="text-[13px] text-ink-muted">Add your first worker, or import from CSV.</p>
        </div>
      ) : (
        <div className="overflow-x-auto card">
          <table className="w-full min-w-[860px]">
            <thead>
              <tr className="bg-surface-sunk">
                {["Worker", "Status", "CoS", "Salary", "Permission expires", "Right to work", "Open duties"].map((h) => (
                  <th key={h} className="text-left px-3.5 py-2 label whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {workers.map((w) => (
                <tr key={w.id} className="border-t border-edge hover:bg-surface-sunk">
                  <td className="px-3.5 py-2.5">
                    <a href={`/workers/${w.id}`} className="font-semibold hover:underline">
                      {w.forename} {w.surname}
                    </a>
                    <span className="block text-[11px] text-ink-muted">
                      {w.jobTitle}{w.sponsoredWorker ? ` · SOC ${w.sponsoredWorker.cosSocCode}` : ""}
                    </span>
                  </td>
                  <td className="px-3.5 py-2.5">
                    {w.status === "left" ? (
                      <StatePill state="mute">Left</StatePill>
                    ) : w.sponsoredWorker ? (
                      <StatePill state="info">Sponsored</StatePill>
                    ) : (
                      <StatePill state="mute">Not sponsored</StatePill>
                    )}
                  </td>
                  <td className="px-3.5 py-2.5 font-mono text-[11.5px] tabular">
                    {w.sponsoredWorker?.cosReference ?? "—"}
                  </td>
                  <td className="px-3.5 py-2.5 font-mono text-[11.5px] tabular">
                    <span className={w.salaryDiverges ? "text-state-critical font-semibold" : ""}>
                      {formatMoney(w.annualSalaryPence as Pence)}
                    </span>
                    {w.salaryDiverges && w.sponsoredWorker ? (
                      <span className="block text-[10.5px] text-ink-muted">
                        CoS {formatMoney(w.sponsoredWorker.cosSalaryPence as Pence)}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-3.5 py-2.5 font-mono text-[11.5px] tabular">
                    {w.sponsoredWorker ? w.sponsoredWorker.permissionExpiresOn.toISOString().slice(0, 10) : "—"}
                  </td>
                  <td className="px-3.5 py-2.5">
                    {!w.rtw || w.rtw.outcome !== "confirmed" ? (
                      <StatePill state="critical">No check</StatePill>
                    ) : w.rtw.excuse === "indefinite" ? (
                      <StatePill state="ok">Indefinite</StatePill>
                    ) : (
                      <StatePill state="warn">
                        Follow-up {w.rtw.followUpDueOn?.toISOString().slice(0, 10) ?? "—"}
                      </StatePill>
                    )}
                  </td>
                  <td className="px-3.5 py-2.5">
                    {w.openObligations === 0 ? (
                      <StatePill state="ok">None</StatePill>
                    ) : (
                      <StatePill state={w.hasBlocking ? "critical" : "warn"}>
                        {w.openObligations}
                      </StatePill>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Shell>
  );
}
