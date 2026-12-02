"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { StatePill } from "@/components/StatePill";
import type { DemoLeaveRecord } from "@/lib/demo-store";

export function LeaveWorkspace({
  employees,
  leaves
}: {
  employees: Array<{ id: string; name: string }>;
  leaves: DemoLeaveRecord[];
}) {
  const router = useRouter();
  const todayIso = new Date().toISOString().slice(0, 10);
  const [employeeId, setEmployeeId] = useState(employees[0]?.id ?? "");
  const [leaveType, setLeaveType] = useState<"annual" | "sick" | "unauthorised">("annual");
  const [startDate, setStartDate] = useState(todayIso);
  const [endDate, setEndDate] = useState(todayIso);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; dutyCount: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submitLeave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    setError(null);
    try {
      const res = await fetch("/api/leave", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ employeeId, leaveType, startDate, endDate, notes })
      });
      const data = (await res.json()) as {
        detail?: string;
        obligationsCreated?: Array<{ title: string }>;
      };
      if (!res.ok) {
        setError(data.detail ?? "Could not submit leave.");
        return;
      }
      const dutyCount = data.obligationsCreated?.length ?? 0;
      setMsg({
        text:
          dutyCount > 0
            ? `Leave recorded. ${dutyCount} UKVI absence reporting duty raised automatically.`
            : "Leave request recorded.",
        dutyCount
      });
      setNotes("");
      router.refresh();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  async function decide(id: string, status: "approved" | "declined") {
    await fetch("/api/leave", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id, status })
    });
    router.refresh();
  }

  return (
    <div className="mt-6 grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
      <form onSubmit={submitLeave} className="card p-5 space-y-4">
        <div>
          <h2 className="font-semibold text-ink-brand">Record or apply for leave</h2>
          <p className="mt-1 text-[12.5px] text-ink-muted">
            Unauthorised absence exceeding 10 consecutive working days raises a sponsor duty automatically.
          </p>
        </div>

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
          Leave type
          <select
            value={leaveType}
            onChange={(e) => setLeaveType(e.target.value as "annual" | "sick" | "unauthorised")}
            className="mt-1.5 w-full rounded-md border border-edge-strong bg-surface px-3 py-2 text-[13.5px] outline-none focus:border-ink-brand"
          >
            <option value="annual">Annual leave</option>
            <option value="sick">Sick leave</option>
            <option value="unauthorised">Unauthorised absence</option>
          </select>
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-[12px] font-medium">
            Start date
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-edge-strong px-3 py-2 text-[13px] font-mono outline-none focus:border-ink-brand"
            />
          </label>
          <label className="block text-[12px] font-medium">
            End date
            <input
              type="date"
              required
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-edge-strong px-3 py-2 text-[13px] font-mono outline-none focus:border-ink-brand"
            />
          </label>
        </div>

        <label className="block text-[12px] font-medium">
          Notes
          <input
            type="text"
            placeholder="Optional context"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="mt-1.5 w-full rounded-md border border-edge-strong px-3 py-2 text-[13.5px] outline-none focus:border-ink-brand"
          />
        </label>

        {error ? <p className="rounded-md bg-state-criticalBg px-3 py-2 text-[12.5px] text-state-critical">{error}</p> : null}
        {msg ? (
          <div className="rounded-md bg-state-okBg px-3 py-2 text-[12.5px] text-state-ok">
            <p>{msg.text}</p>
            {msg.dutyCount > 0 ? (
              <Link href="/duties" className="mt-1 inline-block font-semibold underline">
                Open Reporting duties →
              </Link>
            ) : null}
          </div>
        ) : null}

        <button className="btn-primary w-full" type="submit" disabled={busy || !employeeId}>
          {busy ? "Saving…" : "Submit leave"}
        </button>
      </form>

      <section className="card overflow-x-auto">
        <div className="border-b border-edge p-5">
          <h2 className="font-semibold text-ink-brand">Leave requests &amp; absences</h2>
        </div>
        {leaves.length === 0 ? (
          <div className="p-10 text-center text-[13.5px] text-ink-muted">
            No leave requests have been submitted yet.
          </div>
        ) : (
          <div className="divide-y divide-edge">
            {leaves.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <p className="font-semibold text-ink-brand">{item.employeeName}</p>
                  <p className="text-[12.5px] text-ink-muted">
                    <span className="capitalize">{item.leaveType}</span> · {item.startDate} to {item.endDate} ({item.workingDays} working {item.workingDays === 1 ? "day" : "days"})
                  </p>
                  {item.notes ? <p className="mt-1 text-[12px] text-ink-light">{item.notes}</p> : null}
                </div>
                <div className="flex items-center gap-2">
                  <StatePill
                    state={
                      item.status === "approved"
                        ? "ok"
                        : item.status === "declined"
                          ? "critical"
                          : "warn"
                    }
                  >
                    {item.status}
                  </StatePill>
                  {item.status === "pending" ? (
                    <>
                      <button type="button" className="btn" onClick={() => decide(item.id, "approved")}>
                        Approve
                      </button>
                      <button type="button" className="btn" onClick={() => decide(item.id, "declined")}>
                        Decline
                      </button>
                    </>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
