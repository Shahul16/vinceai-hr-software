import { listWorkers } from "@/lib/queries";
import { pageContext } from "@/lib/page-auth";
import { Shell } from "@/components/Shell";
import { StatePill } from "@/components/StatePill";

export const metadata = { title: "Employees — VinceAI" };
export const dynamic = "force-dynamic";

export default async function EmployeesPage() {
  const { ctx, organisationName } = await pageContext();
  const employees = await listWorkers(ctx);

  return (
    <Shell organisationName={organisationName} current="/employees">
      <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="label mb-2">Vince People</p>
          <h1 className="text-2xl font-semibold tracking-tight">Employees</h1>
          <p className="mt-1 text-[13px] text-ink-muted">The shared employee record used by HR and sponsor compliance.</p>
        </div>
        <button className="btn-primary" type="button">Add employee</button>
      </div>
      <div className="card overflow-x-auto">
        <div className="flex flex-wrap gap-2 border-b border-edge p-3">
          {["Active employees", "Sponsored employees", "Archived employees"].map((tab, index) => (
            <button key={tab} className={`rounded-md px-3 py-2 text-[12px] font-medium ${index === 0 ? "bg-ink text-surface" : "text-ink-muted hover:bg-surface-alt"}`} type="button">
              {tab}
            </button>
          ))}
        </div>
        {employees.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-semibold">No employees yet</p>
            <p className="mt-1 text-[13px] text-ink-muted">Add an employee to start the shared workforce record.</p>
          </div>
        ) : (
          <table className="w-full min-w-[780px] text-[12.5px]">
            <thead><tr className="bg-surface-sunk text-left">{["Employee", "Position", "Salary", "Sponsored", "Right to work", "Open duties"].map((head) => <th className="px-4 py-3 label" key={head}>{head}</th>)}</tr></thead>
            <tbody>{employees.map((employee) => (
              <tr className="border-t border-edge" key={employee.id}>
                <td className="px-4 py-3"><a className="font-semibold hover:underline" href={`/workers/${employee.id}`}>{employee.forename} {employee.surname}</a></td>
                <td className="px-4 py-3 text-ink-muted">{employee.jobTitle}</td>
                <td className="px-4 py-3 font-mono">{employee.sponsoredWorker ? "Tracked" : "—"}</td>
                <td className="px-4 py-3">{employee.sponsoredWorker ? <StatePill state="info">Sponsored</StatePill> : <StatePill state="mute">No</StatePill>}</td>
                <td className="px-4 py-3">{employee.rtw?.outcome === "confirmed" ? <StatePill state="ok">Confirmed</StatePill> : <StatePill state="critical">Needs check</StatePill>}</td>
                <td className="px-4 py-3">{employee.openObligations ? <StatePill state={employee.hasBlocking ? "critical" : "warn"}>{employee.openObligations}</StatePill> : <StatePill state="ok">None</StatePill>}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>
    </Shell>
  );
}
