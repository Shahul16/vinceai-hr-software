import { notFound } from "next/navigation";
import Link from "next/link";
import { formatMoney, type Pence } from "@vw/core";
import { Shell } from "@/components/Shell";
import { StatePill } from "@/components/StatePill";
import { WorkerEditPanels } from "@/components/WorkerEditPanels";
import { pageContext } from "@/lib/page-auth";
import { listEmployeeDocuments } from "@/lib/documents-service";
import { isDemoDeployment } from "@/lib/env";
import { listWorkers } from "@/lib/queries";

export const metadata = { title: "Worker record" };
export const dynamic = "force-dynamic";

export default async function WorkerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ctx, organisationName, licenceNumber } = await pageContext();
  const worker = (await listWorkers(ctx)).find((row) => row.id === id);
  if (!worker) notFound();
  const documents = isDemoDeployment() ? [] : await listEmployeeDocuments(ctx, id);

  const currentSalaryPounds = Math.round(worker.annualSalaryPence / 100);

  return (
    <Shell organisationName={organisationName} licenceNumber={licenceNumber} current="/workers">
      <div className="mb-6">
        <Link className="text-[12.5px] text-ink-muted hover:text-ink-brand hover:underline" href="/workers">
          ← Back to sponsor workers
        </Link>
        <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="label mb-2">Employee record</p>
            <h1 className="text-2xl font-semibold tracking-tight text-ink-brand">
              {worker.forename} {worker.surname}
            </h1>
            <p className="mt-1 text-[13.5px] text-ink-muted">{worker.jobTitle} · {worker.workLocation ?? "United Kingdom"}</p>
          </div>
          {worker.sponsoredWorker ? <StatePill state="info">Sponsored worker</StatePill> : <StatePill state="mute">Not sponsored</StatePill>}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card p-5">
          <h2 className="font-semibold text-ink-brand">Employment</h2>
          <dl className="mt-4 space-y-3 text-[13px]">
            <div className="flex justify-between gap-4">
              <dt className="text-ink-muted">Status</dt>
              <dd className="capitalize font-medium">{worker.status}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-muted">Annual salary</dt>
              <dd className={`font-mono tabular ${worker.salaryDiverges ? "font-semibold text-state-critical" : ""}`}>
                {formatMoney(worker.annualSalaryPence as Pence)}
                {worker.salaryDiverges && worker.sponsoredWorker ? (
                  <span className="ml-2 text-[11px] font-sans text-state-critical">
                    (CoS {formatMoney(worker.sponsoredWorker.cosSalaryPence as Pence)})
                  </span>
                ) : null}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-muted">Open duties</dt>
              <dd className="tabular font-semibold">{worker.openObligations}</dd>
            </div>
          </dl>
        </section>

        <section className="card p-5">
          <h2 className="font-semibold text-ink-brand">Right to work</h2>
          <div className="mt-4">
            {!worker.rtw || worker.rtw.outcome !== "confirmed" ? (
              <StatePill state="critical">No confirmed check</StatePill>
            ) : worker.rtw.excuse === "indefinite" ? (
              <StatePill state="ok">Confirmed · Indefinite</StatePill>
            ) : (
              <StatePill state="warn">
                Confirmed · Follow-up {worker.rtw.followUpDueOn?.toISOString().slice(0, 10) ?? "—"}
              </StatePill>
            )}
          </div>
          <p className="mt-3 text-[13px] text-ink-muted">
            Checks are append-only under Home Office Right to Work guidance. A new check supersedes the previous record.
          </p>
        </section>

        <section className="card p-5 md:col-span-2">
          <h2 className="font-semibold text-ink-brand">Sponsorship</h2>
          {worker.sponsoredWorker ? (
            <dl className="mt-4 grid gap-3 text-[13px] md:grid-cols-3">
              <div>
                <dt className="text-ink-muted">CoS reference</dt>
                <dd className="mt-1 font-mono">{worker.sponsoredWorker.cosReference}</dd>
              </div>
              <div>
                <dt className="text-ink-muted">SOC code</dt>
                <dd className="mt-1 font-mono">{worker.sponsoredWorker.cosSocCode}</dd>
              </div>
              <div>
                <dt className="text-ink-muted">Permission expires</dt>
                <dd className="mt-1 font-mono tabular">
                  {worker.sponsoredWorker.permissionExpiresOn.toISOString().slice(0, 10)}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="mt-3 text-[13px] text-ink-muted">
              No sponsorship record is attached to this employee.
            </p>
          )}
        </section>
      </div>

      <WorkerEditPanels
        workerId={worker.id}
        currentJobTitle={worker.jobTitle}
        currentWorkLocation={worker.workLocation ?? "United Kingdom"}
        currentStatus={worker.status}
        currentSalaryPounds={currentSalaryPounds}
        initialDocuments={documents}
      />
    </Shell>
  );
}
