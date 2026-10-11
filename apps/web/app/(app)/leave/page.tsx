import { pageContext } from "@/lib/page-auth";
import { Shell } from "@/components/Shell";
import { StatePill } from "@/components/StatePill";

export const metadata = { title: "Leave — VinceAI" };

export default async function LeavePage() {
  const { organisationName } = await pageContext();
  return (
    <Shell organisationName={organisationName} current="/leave">
      <div className="mb-6 flex items-end justify-between gap-3"><div><p className="label mb-2">Workforce operations</p><h1 className="text-2xl font-semibold tracking-tight">Leave</h1><p className="mt-1 text-[13px] text-ink-muted">Manage policies, balances and employee leave requests.</p></div><button className="btn-primary" type="button">Apply leave</button></div>
      <div className="grid gap-4 md:grid-cols-3"><div className="card p-5"><p className="label">Policy</p><p className="mt-3 font-semibold">Default annual leave</p><p className="mt-1 text-[12px] text-ink-muted">Configure your organisation policy</p></div><div className="card p-5"><p className="label">Pending requests</p><p className="mt-3 text-2xl font-semibold">0</p><StatePill state="ok">Nothing to approve</StatePill></div><div className="card p-5"><p className="label">Days taken</p><p className="mt-3 text-2xl font-semibold">0</p><p className="mt-1 text-[12px] text-ink-muted">This leave year</p></div></div>
      <section className="card mt-6 overflow-x-auto"><div className="border-b border-edge p-5"><h2 className="font-semibold">Leave requests</h2></div><div className="p-10 text-center text-[13px] text-ink-muted">No leave requests have been submitted.</div></section>
    </Shell>
  );
}
