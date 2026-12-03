import { pageContext } from "@/lib/page-auth";
import { listDischargedObligations, listOpenObligations } from "@/lib/queries";
import { Shell } from "@/components/Shell";
import { StatePill } from "@/components/StatePill";
import { DischargeForm } from "@/components/DischargeForm";

export const metadata = { title: "Reporting duties" };
export const dynamic = "force-dynamic";

export default async function DutiesPage() {
  const { ctx, organisationName, licenceNumber } = await pageContext();
  const [open, done] = await Promise.all([
    listOpenObligations(ctx),
    listDischargedObligations(ctx)
  ]);

  return (
    <Shell organisationName={organisationName} licenceNumber={licenceNumber} current="/duties">
      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight mb-1">Reporting duties</h1>
          <p className="text-[13px] text-ink-muted max-w-[70ch]">
            Deadlines are counted in working days, excluding weekends and the bank holidays of the
            employer&apos;s UK nation calendar.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a className="btn" href="/api/audit-pack?format=csv">
            Download Appendix D CSV
          </a>
          <a className="btn" href="/api/audit-pack?format=json">
            Audit JSON
          </a>
        </div>
      </div>

      {/* The boundary, stated on the screen itself rather than buried in terms. */}
      <div className="card p-4 mb-5 border-l-[3px] border-l-state-info bg-state-infoBg">
        <p className="text-[13px]">
          <strong>Vince AI Workforce does not submit to the Home Office.</strong> There is no public SMS API.
          We detect reportable events, compute UK working-day deadlines, and store audit evidence. Your Level 1 User reports in the Home Office SMS and records the submission reference here.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 mb-6">
        <div className="card p-4">
          <p className="label">10 working days · Sponsored worker events</p>
          <p className="mt-1.5 text-[12.5px] leading-5 text-ink-muted">
            Delayed or non-starting employment, unauthorised absence exceeding 10 consecutive working days, early cessation, or changes to salary, core job duties, SOC role, or primary work location.
          </p>
        </div>
        <div className="card p-4">
          <p className="label">20 working days · Organisation &amp; Key Personnel</p>
          <p className="mt-1.5 text-[12.5px] leading-5 text-ink-muted">
            Updates to Authorising Officer, Key Contact, or Level 1 Users, registered company address changes, trading name updates, insolvency events, or mergers/TUPE structure shifts.
          </p>
        </div>
      </div>

      {open.length === 0 ? (
        <div className="card p-10 text-center mb-8">
          <p className="font-semibold mb-1">Nothing outstanding</p>
          <p className="text-[13px] text-ink-muted">
            Every reporting duty is closed. New ones appear here automatically when a record changes.
          </p>
        </div>
      ) : (
        <div className="card divide-y divide-edge mb-8">
          {open.map((o) => {
            const left = o.workingDaysLeft;
            const state = left === null ? "info" : left < 0 ? "critical" : left <= 3 ? "critical" : "warn";
            const label =
              left === null ? "Scheduled"
              : left < 0 ? `Overdue by ${Math.abs(left)} working ${Math.abs(left) === 1 ? "day" : "days"}`
              : `${left} working ${left === 1 ? "day" : "days"} left`;

            return (
              <div key={o.id} className="p-4">
                <div className="flex flex-wrap items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-[13.5px] font-medium mb-1">{o.title}</p>
                    <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-ink-muted">
                      <StatePill state={state}>{label}</StatePill>
                      <span>{o.detail}</span>
                      <span className="font-mono text-[10.5px]">{o.ruleId}</span>
                    </div>
                    <p className="text-[10.5px] text-ink-light font-mono mt-1.5">
                      Created {o.createdOn.toISOString().slice(0, 10)} · derived automatically, not entered
                    </p>
                    <p className="text-[12px] text-ink-muted mt-2">{o.action}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-[12px] tabular">{o.dueOnIso}</p>
                    <DischargeForm obligationId={o.id} />
                  </div>
                </div>

                <details className="mt-3">
                  <summary className="text-[12px] text-ink-muted cursor-pointer hover:text-ink">
                    Why was this raised?
                  </summary>
                  <div className="mt-2 p-3 rounded-sm bg-surface-sunk border border-edge font-mono text-[11px] leading-relaxed text-ink-muted overflow-x-auto">
                    {(o.trace as Array<{ step: string; detail: string }> | null)?.map((t, i) => (
                      <div key={i}>
                        <span className="text-ink font-medium">{t.step}:</span> {t.detail}
                      </div>
                    ))}
                  </div>
                  <p className="asat mt-2">Rules {o.rulesVersion}</p>
                </details>
              </div>
            );
          })}
        </div>
      )}

      {done.length > 0 ? (
        <>
          <h2 className="text-[15px] font-semibold mb-3">Recently closed</h2>
          <div className="overflow-x-auto card">
            <table className="w-full min-w-[700px]">
              <thead>
                <tr className="bg-surface-sunk">
                  {["Duty", "Worker", "Due", "Closed", "Reference", ""].map((h) => (
                    <th key={h} className="text-left px-3.5 py-2 label whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {done.map((o) => (
                  <tr key={o.id} className="border-t border-edge">
                    <td className="px-3.5 py-2 text-[12.5px]">{o.title.split(" — ")[0]}</td>
                    <td className="px-3.5 py-2 text-[12.5px]">
                      {o.employee ? `${o.employee.forename} ${o.employee.surname}` : "—"}
                    </td>
                    <td className="px-3.5 py-2 font-mono text-[11.5px] tabular">
                      {o.dueOn.toISOString().slice(0, 10)}
                    </td>
                    <td className="px-3.5 py-2 font-mono text-[11.5px] tabular">
                      {o.dischargedOn?.toISOString().slice(0, 10) ?? "—"}
                    </td>
                    <td className="px-3.5 py-2 font-mono text-[11.5px]">{o.smsReference ?? "—"}</td>
                    <td className="px-3.5 py-2">
                      {o.status === "waived"
                        ? <StatePill state="mute">Waived</StatePill>
                        : o.dischargedOn && o.dischargedOn <= o.dueOn
                          ? <StatePill state="ok">On time</StatePill>
                          : <StatePill state="critical">Late</StatePill>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </Shell>
  );
}
