"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { StatePill } from "@/components/StatePill";
import type { DemoTimesheetRecord } from "@/lib/demo-store";

export function TimesheetsWorkspace({
  employees,
  entries
}: {
  employees: Array<{ id: string; name: string }>;
  entries: DemoTimesheetRecord[];
}) {
  const router = useRouter();
  const todayIso = new Date().toISOString().slice(0, 10);
  const [employeeId, setEmployeeId] = useState(employees[0]?.id ?? "");
  const [project, setProject] = useState("Operations & Care Roster");
  const [date, setDate] = useState(todayIso);
  const [hours, setHours] = useState("7.5");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/timesheets", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          employeeId,
          project,
          date,
          hours: Number(hours)
        })
      });
      const data = (await res.json()) as { detail?: string };
      if (!res.ok) {
        setError(data.detail ?? "Could not log timesheet.");
        return;
      }
      router.refresh();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6 grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
      <form onSubmit={submit} className="card p-5 space-y-4">
        <h2 className="font-semibold text-ink-brand">Log working hours</h2>
        <label className="block text-[12px] font-medium">
          Employee
          <select
            value={employeeId}
            onChange={(e) => setEmployeeId(e.target.value)}
            className="mt-1.5 w-full rounded-md border border-edge-strong bg-surface px-3 py-2 text-[13.5px] outline-none focus:border-ink-brand"
          >
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>{emp.name}</option>
            ))}
          </select>
        </label>
        <label className="block text-[12px] font-medium">
          Project or shift
          <input
            required
            value={project}
            onChange={(e) => setProject(e.target.value)}
            className="mt-1.5 w-full rounded-md border border-edge-strong px-3 py-2 text-[13.5px] outline-none focus:border-ink-brand"
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-[12px] font-medium">
            Date
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-edge-strong px-3 py-2 text-[13px] font-mono outline-none focus:border-ink-brand"
            />
          </label>
          <label className="block text-[12px] font-medium">
            Hours
            <input
              type="number"
              min="0.5"
              max="24"
              step="0.5"
              required
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-edge-strong px-3 py-2 text-[13px] font-mono outline-none focus:border-ink-brand"
            />
          </label>
        </div>

        {error ? <p className="rounded-md bg-state-criticalBg px-3 py-2 text-[12.5px] text-state-critical">{error}</p> : null}

        <button className="btn-primary w-full" type="submit" disabled={busy || !employeeId}>
          {busy ? "Saving…" : "Save timesheet"}
        </button>
      </form>

      <section className="card overflow-x-auto">
        <div className="border-b border-edge p-5">
          <h2 className="font-semibold text-ink-brand">Time entries</h2>
        </div>
        {entries.length === 0 ? (
          <div className="p-10 text-center text-[13.5px] text-ink-muted">
            No time entries recorded yet.
          </div>
        ) : (
          <table className="w-full min-w-[540px] text-[13px]">
            <thead className="bg-surface-sunk text-left">
              <tr>
                <th className="px-4 py-3 label">Employee</th>
                <th className="px-4 py-3 label">Project</th>
                <th className="px-4 py-3 label">Date</th>
                <th className="px-4 py-3 label">Hours</th>
                <th className="px-4 py-3 label">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-edge">
              {entries.map((entry) => (
                <tr key={entry.id}>
                  <td className="px-4 py-3 font-semibold text-ink-brand">{entry.employeeName}</td>
                  <td className="px-4 py-3 text-ink-muted">{entry.project}</td>
                  <td className="px-4 py-3 font-mono text-[12px] tabular">{entry.date}</td>
                  <td className="px-4 py-3 font-mono text-[12px] tabular">{entry.hours}h</td>
                  <td className="px-4 py-3">
                    <StatePill state={entry.status === "approved" ? "ok" : "info"}>
                      {entry.status}
                    </StatePill>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
