import Link from "next/link";
import { listWorkers } from "@/lib/queries";
import { pageContext } from "@/lib/page-auth";
import { Shell } from "@/components/Shell";
import { EmployeesTable } from "@/components/EmployeesTable";
import { AddEmployeeForm } from "@/components/AddEmployeeForm";

export const metadata = { title: "Employees" };
export const dynamic = "force-dynamic";

export default async function EmployeesPage() {
  const { ctx, organisationName, licenceNumber } = await pageContext();
  const employees = await listWorkers(ctx);

  const rows = employees.map((employee) => ({
    id: employee.id,
    forename: employee.forename,
    surname: employee.surname,
    jobTitle: employee.jobTitle,
    isSponsored: Boolean(employee.sponsoredWorker),
    rtwConfirmed: employee.rtw?.outcome === "confirmed",
    openObligations: employee.openObligations,
    hasBlocking: employee.hasBlocking
  }));

  return (
    <Shell organisationName={organisationName} licenceNumber={licenceNumber} current="/employees">
      <div className="mb-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="label mb-2">Vince People</p>
            <h1 className="text-2xl font-semibold tracking-tight">Employees</h1>
            <p className="mt-1 text-[13.5px] text-ink-muted">
              The shared employee record used across HR and sponsor compliance. Click any employee to edit salary, role, or Right-to-Work checks.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a className="btn" href="/api/audit-pack?format=csv">
              Appendix D CSV
            </a>
            <Link className="btn" href="/workers">
              View sponsor workers
            </Link>
          </div>
        </div>
        <div className="mt-4">
          <AddEmployeeForm />
        </div>
      </div>

      <EmployeesTable rows={rows} />
    </Shell>
  );
}
