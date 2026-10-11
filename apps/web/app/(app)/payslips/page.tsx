import { pageContext } from "@/lib/page-auth";
import { Shell } from "@/components/Shell";

export const metadata = { title: "Payslips — VinceAI" };

export default async function PayslipsPage() {
  const { organisationName } = await pageContext();
  return (
    <Shell organisationName={organisationName} current="/payslips">
      <div className="mb-6 flex items-end justify-between gap-3"><div><p className="label mb-2">Workforce operations</p><h1 className="text-2xl font-semibold tracking-tight">Payslips</h1><p className="mt-1 text-[13px] text-ink-muted">Keep payroll documents connected to the employee record.</p></div><button className="btn-primary" type="button">Add payslip</button></div>
      <div className="card overflow-x-auto"><table className="w-full min-w-[760px] text-[12.5px]"><thead><tr className="bg-surface-sunk text-left">{["Employee", "Pay period", "Total hours", "Days", "Notes", "Actions"].map((head) => <th className="px-4 py-3 label" key={head}>{head}</th>)}</tr></thead><tbody><tr><td className="border-t border-edge px-4 py-12 text-center text-[13px] text-ink-muted" colSpan={6}>No payslips have been added for this organisation.</td></tr></tbody></table></div>
      <div className="mt-6 grid gap-4 md:grid-cols-3"><div className="card p-5"><p className="label">Current period</p><p className="mt-3 text-2xl font-semibold">—</p><p className="mt-1 text-[12px] text-ink-muted">No approved payroll period</p></div><div className="card p-5"><p className="label">Documents</p><p className="mt-3 text-2xl font-semibold">0</p><p className="mt-1 text-[12px] text-ink-muted">Stored in secure object storage</p></div><div className="card p-5"><p className="label">Export status</p><p className="mt-3 text-2xl font-semibold">Ready</p><p className="mt-1 text-[12px] text-ink-muted">Exports will appear here</p></div></div>
    </Shell>
  );
}
