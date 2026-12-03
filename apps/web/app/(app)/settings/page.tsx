import Link from "next/link";
import { pageContext } from "@/lib/page-auth";
import { getWorkspaceSettings } from "@/lib/queries";
import { Shell } from "@/components/Shell";
import { StatePill } from "@/components/StatePill";
import { SettingsWorkspace } from "@/components/SettingsWorkspace";

export const metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const { ctx, organisationName, licenceNumber } = await pageContext();
  const initial = (await getWorkspaceSettings(ctx)) ?? {
    legalName: organisationName,
    companyNumber: "",
    nation: "england_and_wales" as const,
    licenceNumber: licenceNumber ?? "",
    licenceExpiresOn: "",
    cosAllocation: 0,
    cosUsed: 0,
    authorisingOfficerName: "",
    authorisingOfficerEmail: ""
  };

  return (
    <Shell organisationName={organisationName} licenceNumber={licenceNumber} current="/settings">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="label mb-2">Workspace</p>
          <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
          <p className="mt-1 text-[13.5px] text-ink-muted">
            Configure your legal entity, Sponsor Licence, UK nation bank-holiday calendar, and billing.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a className="btn" href="/api/audit-pack?format=csv">
            Appendix D CSV
          </a>
          <a className="btn" href="/api/audit-pack?format=json">
            Audit JSON
          </a>
        </div>
      </div>

      <SettingsWorkspace initial={initial} />

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="card flex flex-col justify-between p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold text-ink-brand">Billing &amp; invoices</h2>
              <StatePill state="info">Stripe</StatePill>
            </div>
            <p className="mt-2 text-[13.5px] leading-6 text-ink-muted">
              Payment methods, VAT details, Bacs Direct Debit, promotion codes, and Stripe Customer Portal.
            </p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link className="btn-primary" href="/settings/billing">
              Manage billing
            </Link>
            <Link className="btn" href="/subscription">
              View subscription
            </Link>
          </div>
        </div>

        <div className="card flex flex-col justify-between p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold text-ink-brand">Appendix D Inspection Export</h2>
              <StatePill state="ok">Append-only</StatePill>
            </div>
            <p className="mt-2 text-[13.5px] leading-6 text-ink-muted">
              Download a full inspection register covering sponsored workers, CoS salary/role comparisons, Right-to-Work checks, and SMS submission references.
            </p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <a className="btn" href="/api/audit-pack?format=csv">
              Download CSV pack
            </a>
            <a className="btn" href="/api/audit-pack?format=json">
              Download JSON pack
            </a>
          </div>
        </div>
      </div>
    </Shell>
  );
}
