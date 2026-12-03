"use client";

import { useState } from "react";

const ROLES = [
  {
    role: "Authorising Officers",
    headline: "Full oversight before Home Office inspections",
    summary:
      "Track Sponsor Licence expiry, CoS headroom, open 10-day worker duties, and 20-day corporate updates without waiting for status emails."
  },
  {
    role: "HR & People Teams",
    headline: "Zero duplicate updates across HR and SMS",
    summary:
      "Record pay adjustments, work location changes, timesheets, and absences in one place — statutory sponsor checks run automatically behind the scenes."
  },
  {
    role: "Level 1 Users & Legal Leads",
    headline: "Traceable evidence for every filing",
    summary:
      "Review rule-versioned duty traces, record UKVI SMS confirmation references cleanly, and download inspection-ready Appendix D packs in seconds."
  }
];

type CapabilityCategory = "all" | "sponsor" | "hr" | "operations";

const CAPABILITIES: Array<{
  title: string;
  category: Exclude<CapabilityCategory, "all">;
  groupLabel: string;
  description: string;
}> = [
  {
    title: "Appendix D Inspection Export",
    category: "sponsor",
    groupLabel: "Sponsor Compliance",
    description: "Download CSV or JSON inspection bundles pairing worker records, CoS figures, RTW checks, and closed SMS references."
  },
  {
    title: "Section 15 Statutory Excuse Log",
    category: "sponsor",
    groupLabel: "Sponsor Compliance",
    description: "Append-only verification logs for online share codes, IDSP checks, List B follow-ups, and +2 year retention rules."
  },
  {
    title: "10 & 20 Working-Day Clocks",
    category: "sponsor",
    groupLabel: "Sponsor Compliance",
    description: "Computes UKVI SMS windows excluding weekends and regional bank holidays across England & Wales, Scotland, and NI."
  },
  {
    title: "Salary vs CoS Reconciliation",
    category: "sponsor",
    groupLabel: "Sponsor Compliance",
    description: "Detects live salary or role divergence from Certificate of Sponsorship records the moment HR commits an edit."
  },
  {
    title: "Shared Employment Ledger",
    category: "hr",
    groupLabel: "HR & People",
    description: "One authoritative record covering employment status, contracted hours, site location, and role changes."
  },
  {
    title: "Sponsor Licence & AO Register",
    category: "hr",
    groupLabel: "HR & People",
    description: "Maintain licence number, expiry date, annual CoS allocation, and Authorising Officer contact records."
  },
  {
    title: "Leave & Unauthorised Absence Alerts",
    category: "operations",
    groupLabel: "Workforce Operations",
    description: "Log holiday, sickness, and unauthorised absences with automated 10-consecutive-working-day UKVI reporting triggers."
  },
  {
    title: "Timesheets & Staff Notices",
    category: "operations",
    groupLabel: "Workforce Operations",
    description: "Maintain auditable shift-hour logs and timestamped workplace announcements across all admin seats."
  }
];

const FILTERS: Array<{ id: CapabilityCategory; label: string }> = [
  { id: "all", label: "All Capabilities" },
  { id: "sponsor", label: "Sponsor Compliance" },
  { id: "hr", label: "HR & Records" },
  { id: "operations", label: "Operations & Exports" }
];

export function RolesAndCapabilities() {
  const [filter, setFilter] = useState<CapabilityCategory>("all");

  const visibleCapabilities =
    filter === "all" ? CAPABILITIES : CAPABILITIES.filter((c) => c.category === filter);

  return (
    <div className="space-y-20">
      {/* Role Value Section */}
      <div>
        <div className="max-w-2xl">
          <span className="label">Designed for Key Personnel</span>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-ink-brand sm:text-4xl">
            Every licence holder stays accountable with shared evidence
          </h2>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          {ROLES.map((item) => (
            <article
              key={item.role}
              className="flex flex-col justify-between rounded-xl border border-edge bg-surface-sunk p-7"
            >
              <div>
                <div className="label">{item.role}</div>
                <h3 className="mt-3 text-xl font-bold tracking-tight text-ink-brand">
                  {item.headline}
                </h3>
                <p className="mt-3 text-[15px] leading-7 text-ink-muted">{item.summary}</p>
              </div>
            </article>
          ))}
        </div>
      </div>

      {/* Filterable Capabilities Grid */}
      <div>
        <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <span className="label">Built-in controls</span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-ink-brand sm:text-4xl">
              Mandatory compliance tooling included on every plan
            </h2>
          </div>

          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter capabilities">
            {FILTERS.map((f) => {
              const active = filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(f.id)}
                  className={`min-h-[38px] rounded-pill px-4 py-1.5 text-[13px] font-semibold transition ${
                    active
                      ? "bg-ink-brand text-white"
                      : "border border-edge bg-surface text-ink-muted hover:border-edge-strong hover:text-ink-brand"
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {visibleCapabilities.map((cap) => (
            <div
              key={cap.title}
              className="rounded-xl border border-edge bg-surface-sunk p-6 transition hover:border-edge-strong hover:bg-surface hover:shadow-sm"
            >
              <div className="label">{cap.groupLabel}</div>
              <h3 className="mt-3 text-[17px] font-bold tracking-tight text-ink-brand">
                {cap.title}
              </h3>
              <p className="mt-2 text-[14px] leading-6 text-ink-muted">{cap.description}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
