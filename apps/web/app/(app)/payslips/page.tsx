import { pageContext } from "@/lib/page-auth";
import { Shell } from "@/components/Shell";
import { StatePill } from "@/components/StatePill";

export const metadata = { title: "Payslips" };

export default async function PayslipsPage() {
  const { organisationName } = await pageContext();
  return (
    <Shell organisationName={organisationName} current="/payslips">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="label mb-2">Workforce operations</p>
          <h1 className="text-2xl font-semibold tracking-tight">Payslips</h1>
          <p className="mt-1 text-[13.5px] text-ink-muted">
            Payroll documents connected to the shared employee record.
          </p>
        </div>
        <StatePill state="mute">Phase 2 module</StatePill>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[760px] text-[13px]">
          <thead>
            <tr className="bg-surface-sunk text-left">
              {["Employee", "Pay period", "Total hours", "Days", "Notes", "Status"].map((head) => (
                <th className="px-4 py-3 label" key={head}>{head}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border-t border-edge px-4 py-12 text-center text-[13.5px] text-ink-muted" colSpan={6}>
                No payslips have been generated for this organisation yet.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </Shell>
  );
}
