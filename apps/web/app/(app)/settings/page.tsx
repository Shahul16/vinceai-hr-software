import { pageContext } from "@/lib/page-auth";
import { Shell } from "@/components/Shell";

export const metadata = { title: "Settings — VinceAI" };

export default async function SettingsPage() {
  const { organisationName } = await pageContext();
  return (
    <Shell organisationName={organisationName} current="/settings">
      <div className="mb-6"><p className="label mb-2">Workspace</p><h1 className="text-2xl font-semibold tracking-tight">Settings</h1><p className="mt-1 text-[13px] text-ink-muted">Configure your organisation, access and compliance preferences.</p></div>
      <div className="grid gap-4 md:grid-cols-2">{[
        ["Organisation", "Name, address, nation and sponsor licence details"],
        ["Workdays", "Working-week and bank holiday configuration"],
        ["Team access", "Roles, invitations and multi-factor authentication"],
        ["Notifications", "Expiry alerts, duty reminders and delivery preferences"],
        ["Documents", "Secure document storage and retention configuration"],
        ["Audit trail", "Review changes to employee and compliance records"]
      ].map(([title, description]) => <a className="card p-5 transition hover:border-edge-strong hover:shadow-sm" href="#" key={title}><h2 className="font-semibold">{title}</h2><p className="mt-2 text-[13px] leading-5 text-ink-muted">{description}</p><span className="mt-4 inline-block text-[12px] font-medium text-ink underline">Open settings</span></a>)}</div>
    </Shell>
  );
}
