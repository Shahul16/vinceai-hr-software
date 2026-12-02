"use client";

import { useState } from "react";
import Link from "next/link";
import { StatePill } from "@/components/StatePill";

export interface EmployeeRow {
  id: string;
  forename: string;
  surname: string;
  jobTitle: string;
  isSponsored: boolean;
  rtwConfirmed: boolean;
  openObligations: number;
  hasBlocking: boolean;
}

type FilterTab = "all" | "sponsored" | "non_sponsored";

export function EmployeesTable({ rows }: { rows: EmployeeRow[] }) {
  const [tab, setTab] = useState<FilterTab>("all");

  const filtered =
    tab === "all"
      ? rows
      : tab === "sponsored"
        ? rows.filter((r) => r.isSponsored)
        : rows.filter((r) => !r.isSponsored);

  const tabs: Array<{ id: FilterTab; label: string; count: number }> = [
    { id: "all", label: "All employees", count: rows.length },
    { id: "sponsored", label: "Sponsored", count: rows.filter((r) => r.isSponsored).length },
    { id: "non_sponsored", label: "Not sponsored", count: rows.filter((r) => !r.isSponsored).length }
  ];

  return (
    <div className="card overflow-x-auto">
      <div className="flex flex-wrap gap-2 border-b border-edge p-3" role="tablist" aria-label="Filter employees">
        {tabs.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`min-h-[36px] rounded-md px-3.5 py-1.5 text-[12.5px] font-medium transition ${
                active
                  ? "bg-ink-brand text-surface"
                  : "text-ink-muted hover:bg-surface-alt hover:text-ink-brand"
              }`}
            >
              {item.label} ({item.count})
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="p-12 text-center">
          <p className="font-semibold text-ink-brand">No employees in this view</p>
          <p className="mt-1 text-[13.5px] text-ink-muted">
            Switch tabs above or add an employee record to get started.
          </p>
        </div>
      ) : (
        <table className="w-full min-w-[780px] text-[13px]">
          <thead>
            <tr className="bg-surface-sunk text-left">
              {["Employee", "Position", "Record status", "Sponsored", "Right to work", "Open duties"].map((head) => (
                <th className="px-4 py-3 label" key={head}>{head}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((employee) => (
              <tr className="border-t border-edge hover:bg-surface-sunk" key={employee.id}>
                <td className="px-4 py-3">
                  <Link className="font-semibold text-ink-brand hover:underline" href={`/workers/${employee.id}`}>
                    {employee.forename} {employee.surname}
                  </Link>
                </td>
                <td className="px-4 py-3 text-ink-muted">{employee.jobTitle}</td>
                <td className="px-4 py-3 font-mono text-[12px]">
                  {employee.isSponsored ? "Tracked" : "Standard"}
                </td>
                <td className="px-4 py-3">
                  {employee.isSponsored ? (
                    <StatePill state="info">Sponsored</StatePill>
                  ) : (
                    <StatePill state="mute">No</StatePill>
                  )}
                </td>
                <td className="px-4 py-3">
                  {employee.rtwConfirmed ? (
                    <StatePill state="ok">Confirmed</StatePill>
                  ) : (
                    <StatePill state="critical">Needs check</StatePill>
                  )}
                </td>
                <td className="px-4 py-3">
                  {employee.openObligations ? (
                    <StatePill state={employee.hasBlocking ? "critical" : "warn"}>
                      {employee.openObligations}
                    </StatePill>
                  ) : (
                    <StatePill state="ok">None</StatePill>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
