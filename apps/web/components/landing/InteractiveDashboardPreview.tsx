"use client";

import { useState } from "react";
import Image from "next/image";
import { StatePill } from "@/components/StatePill";

type TabId = "overview" | "alerts" | "reporting";

const TABS: Array<{ id: TabId; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "alerts", label: "Expiry Alerts" },
  { id: "reporting", label: "Sponsor Reporting" }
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
                  Northbridge Care Services Ltd
                </div>
                <div className="text-[12px] text-ink-muted">
                  Sponsor Licence Workspace · Sample View
                </div>
              </div>
            </div>
            <StatePill state="ok">Active monitoring</StatePill>
          </div>

          {/* Interactive view switcher */}
          <div className="border-b border-edge bg-surface-sunk px-4 py-2.5 sm:px-6">
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Workspace preview tabs">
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
                    { label: "Total Employees", value: "24", state: "ok" as const, status: "Up to date" },
                    { label: "Sponsored Staff", value: "11", state: "info" as const, status: "Tracked" },
                    { label: "Upcoming Tasks", value: "2", state: "warn" as const, status: "Action due" },
                    { label: "RTW Follow-ups", value: "1", state: "critical" as const, status: "Due soon" }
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
                    <div className="text-[14px] font-bold text-ink-brand">Priority Compliance Tasks</div>
                    <span className="text-[12px] text-ink-muted">Updated automatically from staff records</span>
                  </div>
                  <div className="mt-3 space-y-2.5 text-[13.5px]">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-edge bg-surface-sunk px-4 py-3">
                      <div>
                        <span className="font-semibold text-ink-brand">Salary update check — A. Patel</span>
                        <span className="block text-[12.5px] text-ink-muted">
                          Pay changed from CoS figure · SMS note prepared for your team
                        </span>
                      </div>
                      <StatePill state="warn">{reportingWorkingDays} working days</StatePill>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-edge bg-surface-sunk px-4 py-3">
                      <div>
                        <span className="font-semibold text-ink-brand">Right-to-work re-check — M. Okafor</span>
                        <span className="block text-[12.5px] text-ink-muted">
                          Time-limited visa · Follow-up share code check due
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
                      <th className="px-4 py-3 text-[12px] font-semibold text-ink-muted">Employee</th>
                      <th className="px-4 py-3 text-[12px] font-semibold text-ink-muted">Document</th>
                      <th className="px-4 py-3 text-[12px] font-semibold text-ink-muted">Check Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-edge">
                    <tr>
                      <td className="px-4 py-3 font-semibold">A. Patel</td>
                      <td className="px-4 py-3 text-ink-muted">Passport &amp; eVisa Share Code</td>
                      <td className="px-4 py-3"><StatePill state="ok">Verified</StatePill></td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-semibold">M. Okafor</td>
                      <td className="px-4 py-3 text-ink-muted">Skilled Worker Permission</td>
                      <td className="px-4 py-3"><StatePill state="warn">Follow-up due</StatePill></td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-semibold">C. Gallagher</td>
                      <td className="px-4 py-3 text-ink-muted">UK Passport Check</td>
                      <td className="px-4 py-3"><StatePill state="ok">Confirmed</StatePill></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : null}

            {activeTab === "reporting" ? (
              <div className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-lg border border-edge bg-surface p-5">
                    <StatePill state="info">Step 1 · Change entered once</StatePill>
                    <p className="mt-3 text-[15px] font-bold text-ink-brand">
                      HR updates an employee&apos;s salary
                    </p>
                    <p className="mt-1.5 text-[13.5px] leading-6 text-ink-muted">
                      Because HR and sponsor records live together, Vince AI compares the new salary against the Certificate of Sponsorship automatically.
                    </p>
                  </div>
                  <div className="rounded-lg border border-edge bg-surface p-5">
                    <StatePill state="warn">Step 2 · {reportingWorkingDays}-working-day reminder</StatePill>
                    <p className="mt-3 text-[15px] font-bold text-ink-brand">
                      Your team gets a clear SMS checklist
                    </p>
                    <p className="mt-1.5 text-[13.5px] leading-6 text-ink-muted">
                      We compute the deadline using UK bank holidays, prepare the details, and store your Home Office SMS reference once reported.
                    </p>
                  </div>
                </div>
                <p className="text-[12.5px] text-ink-muted">
                  Note: Vince AI Workforce does not submit directly to the Home Office — your Key Personnel file in SMS and record the reference here for inspection readiness.
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
