import { pageContext } from "@/lib/page-auth";
import { Shell } from "@/components/Shell";
import { StatePill } from "@/components/StatePill";
import { AnnouncementsWorkspace } from "@/components/AnnouncementsWorkspace";
import { isDemoDeployment } from "@/lib/env";
import { demoListAnnouncements } from "@/lib/demo-store";

export const metadata = { title: "Announcements" };
export const dynamic = "force-dynamic";

export default async function AnnouncementsPage() {
  const { organisationName } = await pageContext();
  const items = isDemoDeployment() ? demoListAnnouncements() : [];

  return (
    <Shell organisationName={organisationName} current="/announcements">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="label mb-2">Workforce operations</p>
          <h1 className="text-2xl font-semibold tracking-tight">Announcements</h1>
          <p className="mt-1 text-[13.5px] text-ink-muted">
            Share clear, auditable policy updates with your workforce.
          </p>
        </div>
        <StatePill state="info">{items.length} published</StatePill>
      </div>

      <AnnouncementsWorkspace items={items} />
    </Shell>
  );
}
