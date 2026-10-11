import { pageContext } from "@/lib/page-auth";
import { Shell } from "@/components/Shell";

export const metadata = { title: "Announcements — VinceAI" };

export default async function AnnouncementsPage() {
  const { organisationName } = await pageContext();
  return (
    <Shell organisationName={organisationName} current="/announcements">
      <div className="mb-6 flex items-end justify-between gap-3"><div><p className="label mb-2">Workforce operations</p><h1 className="text-2xl font-semibold tracking-tight">Announcements</h1><p className="mt-1 text-[13px] text-ink-muted">Share clear, auditable updates with your workforce.</p></div><button className="btn-primary" type="button">New announcement</button></div>
      <div className="card p-10 text-center"><div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-state-infoBg text-state-info">i</div><p className="mt-4 font-semibold">No announcements yet</p><p className="mt-1 text-[13px] text-ink-muted">Create an announcement when your team needs a single source of truth.</p></div>
    </Shell>
  );
}
