"use client";

import { useState } from "react";
import Image from "next/image";
import { StatePill } from "@/components/StatePill";

type TabId = "overview" | "alerts" | "reporting";

const TABS: Array<{ id: TabId; label: string }> = [
  { id: "overview", label: "Obligation Ledger" },
  { id: "alerts", label: "Statutory Excuses" },
  { id: "reporting", label: "CoS Alignment" }
];

export function InteractiveDashboardPreview({
  reportingWorkingDays
}: {
  reportingWorkingDays: number;
}) {
  const [activeTab, setActiveTab] = useState<TabId>("overview");

  return (
    <div className="relative mx-auto mt-12 max-w-[960px] text-left">
      <div className="rounded-[26px] border border-white/15 bg-white/[0.06] p-2.5 shadow-elevated sm:p-4">
        <div className="overflow-hidden rounded-[18px] border border-edge bg-surface-warm text-ink-brand">
          {/* Top workspace header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-edge bg-surface px-4 py-3.5 sm:px-6">
            <div className="flex items-center gap-3">
              <Image
                src="/brand-assets/svg/workforce-mark.svg"
                alt=""
                width={26}
                height={26}
                className="h-6 w-6"
              />
              <div>
                <div className="text-[13.5px] font-bold leading-tight text-ink-brand">
                  Northbridge Logistics &amp; Care Group Ltd
                </div>
                <div className="text-[12px] text-ink-muted">
                  England &amp; Wales Calendar · Appendix D &amp; SMS Register
                </div>
              </div>
            </div>
            <StatePill state="ok">Inspection ready</StatePill>
          </div>

          {/* Interactive view switcher */}
          <div className="border-b border-edge bg-surface-sunk px-4 py-2.5 sm:px-6">
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Workspace interface tabs">
              {TABS.map((tab) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveTab(tab.id)}
                    className={`min-h-[36px] rounded-md px-3.5 py-1.5 text-[13px] font-medium transition ${
                      selected
                        ? "bg-ink-brand text-white shadow-xs"
                        : "text-ink-muted hover:bg-surface-alt hover:text-ink-brand"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tab content */}
          <div className="p-4 sm:p-6">
            {activeTab === "overview" ? (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    { label: "Total Workforce", value: "24", state: "ok" as const, status: "Single record" },
                    { label: "CoS Holders", value: "11", state: "info" as const, status: "Pay matched" },
                    { label: "Open SMS Duties", value: "2", state: "warn" as const, status: "Action due" },
                    { label: "List B Follow-Ups", value: "1", state: "critical" as const, status: "Schedule active" }
                  ].map((item) => (
                    <div key={item.label} className="rounded-lg border border-edge bg-surface p-4">
                      <div className="text-[12px] font-medium text-ink-muted">{item.label}</div>
                      <div className="mt-2 text-3xl font-extrabold tracking-tight tabular">{item.value}</div>
                      <div className="mt-2.5">
                        <StatePill state={item.state}>{item.status}</StatePill>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded-lg border border-edge bg-surface p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-edge pb-3">
                    <div className="text-[14px] font-bold text-ink-brand">Triggered SMS Reporting Queue</div>
                    <span className="text-[12px] text-ink-muted">Derived atomically from HR changes</span>
                  </div>
                  <div className="mt-3 space-y-2.5 text-[13.5px]">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-edge bg-surface-sunk px-4 py-3">
                      <div>
                        <span className="font-semibold text-ink-brand">UKVI-RPT-SALARY — A. Patel</span>
                        <span className="block text-[12.5px] text-ink-muted">
                          Salary amended above CoS baseline · Record SMS reference once filed
                        </span>
                      </div>
                      <StatePill state="warn">{reportingWorkingDays} working days</StatePill>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-edge bg-surface-sunk px-4 py-3">
                      <div>
                        <span className="font-semibold text-ink-brand">RTW-FOLLOWUP — M. Okafor</span>
                        <span className="block text-[12.5px] text-ink-muted">
                          Time-limited List B permission · Home Office share code re-check due
                        </span>
                      </div>
                      <StatePill state="critical">3 working days left</StatePill>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            {activeTab === "alerts" ? (
              <div className="overflow-x-auto rounded-lg border border-edge bg-surface">
                <table className="w-full min-w-[540px] text-left text-[13.5px]">
                  <thead className="bg-surface-sunk">
                    <tr>
                      <th className="px-4 py-3 text-[12px] font-semibold text-ink-muted">Worker</th>
                      <th className="px-4 py-3 text-[12px] font-semibold text-ink-muted">Check Method</th>
                      <th className="px-4 py-3 text-[12px] font-semibold text-ink-muted">Excuse Outcome</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-edge">
                    <tr>
                      <td className="px-4 py-3 font-semibold">A. Patel</td>
                      <td className="px-4 py-3 text-ink-muted">Online eVisa Share Code</td>
                      <td className="px-4 py-3"><StatePill state="ok">Time-limited excuse logged</StatePill></td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-semibold">M. Okafor</td>
                      <td className="px-4 py-3 text-ink-muted">List B Permission</td>
                      <td className="px-4 py-3"><StatePill state="warn">Follow-up scheduled</StatePill></td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-semibold">C. Gallagher</td>
                      <td className="px-4 py-3 text-ink-muted">UK Passport / IDSP</td>
                      <td className="px-4 py-3"><StatePill state="ok">Indefinite statutory excuse</StatePill></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : null}

            {activeTab === "reporting" ? (
              <div className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-lg border border-edge bg-surface p-5">
                    <StatePill state="info">Event Committed</StatePill>
                    <p className="mt-3 text-[15px] font-bold text-ink-brand">
                      Single HR transaction checks CoS baseline
                    </p>
                    <p className="mt-1.5 text-[13.5px] leading-6 text-ink-muted">
                      Editing a worker&apos;s salary, job title, or work site compares live employment fields against their Certificate of Sponsorship in the same database write.
                    </p>
                  </div>
                  <div className="rounded-lg border border-edge bg-surface p-5">
                    <StatePill state="warn">UKVI Clock Started</StatePill>
                    <p className="mt-3 text-[15px] font-bold text-ink-brand">
                      Exact {reportingWorkingDays}-working-day deadline computed
                    </p>
                    <p className="mt-1.5 text-[13.5px] leading-6 text-ink-muted">
                      Weekends and England, Scotland, or Northern Ireland bank holidays are excluded automatically, with an Appendix D audit trace ready to export.
                    </p>
                  </div>
                </div>
                <p className="text-[12.5px] text-ink-muted">
                  Notice: Key Personnel file reports directly in the Home Office Sponsorship Management System (SMS) and log the confirmation reference here for inspection audits.
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
