import { notFound } from "next/navigation";
import Link from "next/link";
import { formatMoney, type Pence } from "@vw/core";
import { Shell } from "@/components/Shell";
import { StatePill } from "@/components/StatePill";
import { pageContext } from "@/lib/page-auth";
import { listWorkers } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function WorkerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ctx, organisationName } = await pageContext();
  const worker = (await listWorkers(ctx)).find((row) => row.id === id);
  if (!worker) notFound();

  return (
    <Shell organisationName={organisationName} current="/workers">
      <div className="mb-6">
        <Link className="text-[12px] text-ink-muted hover:text-ink hover:underline" href="/workers">← Back to sponsor workers</Link>
        <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="label mb-2">Employee record</p>
            <h1 className="text-2xl font-semibold tracking-tight">{worker.forename} {worker.surname}</h1>
            <p className="mt-1 text-[13px] text-ink-muted">{worker.jobTitle}</p>
          </div>
          {worker.sponsoredWorker ? <StatePill state="info">Sponsored worker</StatePill> : <StatePill state="mute">Not sponsored</StatePill>}
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="card p-5">
          <h2 className="font-semibold">Employment</h2>
          <dl className="mt-4 space-y-3 text-[13px]">
            <div className="flex justify-between gap-4"><dt className="text-ink-muted">Status</dt><dd>{worker.status}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-ink-muted">Annual salary</dt><dd className="font-mono">{formatMoney(worker.annualSalaryPence as Pence)}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-ink-muted">Open duties</dt><dd>{worker.openObligations}</dd></div>
          </dl>
        </section>
        <section className="card p-5">
          <h2 className="font-semibold">Right to work</h2>
          <div className="mt-4">{worker.rtw?.outcome === "confirmed" ? <StatePill state="ok">Confirmed</StatePill> : <StatePill state="critical">No confirmed check</StatePill>}</div>
          <p className="mt-3 text-[13px] text-ink-muted">Checks are append-only. A new assessment supersedes the previous record.</p>
        </section>
        <section className="card p-5 md:col-span-2">
          <h2 className="font-semibold">Sponsorship</h2>
          {worker.sponsoredWorker ? <dl className="mt-4 grid gap-3 text-[13px] md:grid-cols-3"><div><dt className="text-ink-muted">CoS reference</dt><dd className="mt-1 font-mono">{worker.sponsoredWorker.cosReference}</dd></div><div><dt className="text-ink-muted">SOC code</dt><dd className="mt-1 font-mono">{worker.sponsoredWorker.cosSocCode}</dd></div><div><dt className="text-ink-muted">Permission expires</dt><dd className="mt-1 font-mono">{worker.sponsoredWorker.permissionExpiresOn.toISOString().slice(0, 10)}</dd></div></dl> : <p className="mt-3 text-[13px] text-ink-muted">No sponsorship record is attached to this employee.</p>}
        </section>
      </div>
    </Shell>
  );
}
