import { pageContext } from "@/lib/page-auth";
import { Shell } from "@/components/Shell";

export const metadata = { title: "Timesheets — VinceAI" };

export default async function TimesheetsPage() {
  const { organisationName } = await pageContext();
  return (
    <Shell organisationName={organisationName} current="/timesheets">
      <div className="mb-6 flex items-end justify-between gap-3"><div><p className="label mb-2">Workforce operations</p><h1 className="text-2xl font-semibold tracking-tight">Timesheets</h1><p className="mt-1 text-[13px] text-ink-muted">Capture working time by employee and project.</p></div><button className="btn-primary" type="button">Add timesheet</button></div>
      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <section className="card p-5"><div className="mb-5 flex items-center justify-between"><h2 className="font-semibold">October 2026</h2><div className="flex gap-2"><button className="btn" type="button">Previous</button><button className="btn" type="button">Today</button></div></div><div className="grid grid-cols-7 overflow-hidden rounded-md border border-edge text-center text-[12px]"><div className="col-span-7 grid grid-cols-7 bg-surface-sunk">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <div className="border-b border-edge p-3 label" key={day}>{day}</div>)}</div>{Array.from({ length: 35 }, (_, index) => <div className="min-h-20 border-b border-r border-edge p-2 text-right text-ink-muted" key={index}>{index < 3 ? "" : index - 2}</div>)}</div></section>
        <section className="card p-5"><h2 className="font-semibold">Add timesheet</h2><div className="mt-5 space-y-4">{["Employee", "Project", "Start time", "End time"].map((field) => <label className="block text-[12px] font-medium" key={field}>{field}<input className="mt-1.5 w-full rounded-md border border-edge px-3 py-2.5 text-sm outline-none focus:border-ink" placeholder={`Select ${field.toLowerCase()}`} /></label>)}<button className="btn-primary w-full" type="button">Save timesheet</button></div></section>
      </div>
      <section className="card mt-6 overflow-x-auto p-5"><div className="mb-4 flex items-center justify-between"><h2 className="font-semibold">Monthly report</h2><button className="btn" type="button">Export</button></div><div className="p-8 text-center text-[13px] text-ink-muted">Select an employee to view their approved time entries.</div></section>
    </Shell>
  );
}
