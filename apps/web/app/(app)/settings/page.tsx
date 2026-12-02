import Link from "next/link";
import { pageContext } from "@/lib/page-auth";
import { Shell } from "@/components/Shell";
import { StatePill } from "@/components/StatePill";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { organisationName } = await pageContext();

  const sections = [
    {
      title: "Billing & invoices",
      description: "Payment methods, VAT details, Bacs Direct Debit and billing history.",
      href: "/settings/billing",
      actionLabel: "Manage billing",
      status: { state: "info" as const, text: "Available" }
    },
    {
      title: "Subscription plan",
      description: "Active headcount tier, monthly or annual billing cadence and plan upgrades.",
      href: "/subscription",
      actionLabel: "View subscription",
      status: { state: "ok" as const, text: "Active" }
    },
    {
      title: "Organisation & bank holidays",
      description: "Registered trading name, nation calendar (England & Wales, Scotland, NI) and sponsor licence.",
      status: { state: "ok" as const, text: "Configured" }
    },
    {
      title: "Team access & MFA",
      description: "Role-based permissions and two-factor authentication for Key Personnel.",
      status: { state: "ok" as const, text: "Enforced" }
    },
    {
      title: "Notifications & reminders",
      description: "Advance reminders for visa expiry, passport renewal and reporting deadlines.",
      status: { state: "ok" as const, text: "Enabled" }
    },
    {
      title: "Audit trail & exports",
      description: "Immutable history of employee record updates and discharged sponsor duties.",
      status: { state: "ok" as const, text: "Recording" }
    }
  ];

  return (
    <Shell organisationName={organisationName} current="/settings">
      <div className="mb-6">
        <p className="label mb-2">Workspace</p>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-[13.5px] text-ink-muted">
          Configure your organisation, billing and compliance preferences.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {sections.map((section) => (
          <div key={section.title} className="card flex flex-col justify-between p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold text-ink-brand">{section.title}</h2>
                <StatePill state={section.status.state}>{section.status.text}</StatePill>
              </div>
              <p className="mt-2 text-[13.5px] leading-6 text-ink-muted">{section.description}</p>
            </div>
            {section.href ? (
              <div className="mt-4">
                <Link className="btn" href={section.href}>
                  {section.actionLabel}
                </Link>
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </Shell>
  );
}
