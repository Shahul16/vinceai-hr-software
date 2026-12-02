"use client";

import { useState } from "react";

const ROLES = [
  {
    role: "Authorising Officers",
    headline: "Clear oversight of sponsor records",
    summary:
      "See sponsored workers, upcoming visa expiries, and open Home Office SMS duties in one place instead of chasing spreadsheets across departments."
  },
  {
    role: "HR & People Managers",
    headline: "One record from hire to exit",
    summary:
      "Enter a salary change, address update, or absence once. HR records stay current and potential sponsor reporting duties are flagged automatically."
  },
  {
    role: "Compliance & Legal Leads",
    headline: "Inspection-ready evidence trails",
    summary:
      "Keep right-to-work checks, Appendix D documents, and recorded SMS submission references linked to each employee with timestamped history."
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
    title: "Expiry Alerts",
    category: "sponsor",
    groupLabel: "Sponsor Compliance",
    description: "Advance reminders before passports, visas, right-to-work checks, or Certificates of Sponsorship expire."
  },
  {
    title: "Right-to-Work Checks",
    category: "sponsor",
    groupLabel: "Sponsor Compliance",
    description: "Record verification outcomes, retain historical checks, and schedule follow-ups for time-limited visas."
  },
  {
    title: "Working-Day Duty Tracker",
    category: "sponsor",
    groupLabel: "Sponsor Compliance",
    description: "Computes UKVI reporting deadlines excluding weekends and England & Wales, Scotland, or NI bank holidays."
  },
  {
    title: "Salary & CoS Alignment",
    category: "sponsor",
    groupLabel: "Sponsor Compliance",
    description: "Highlights immediately when a salary change diverges from a worker's Certificate of Sponsorship."
  },
  {
    title: "Shared Employee Record",
    category: "hr",
    groupLabel: "HR & People",
    description: "Manage onboarding, contracts, role changes, and offboarding on one source of truth."
  },
  {
    title: "Appendix D Document Vault",
    category: "hr",
    groupLabel: "HR & People",
    description: "Store mandatory sponsor and HR records securely with clear ownership and retention tracking."
  },
  {
    title: "Leave & Absence Monitoring",
    category: "operations",
    groupLabel: "Workforce Operations",
    description: "Manage holiday requests and surface prolonged unauthorised absences that may trigger sponsor reporting."
  },
  {
    title: "Audit & SMS Reference History",
    category: "operations",
    groupLabel: "Workforce Operations",
    description: "Keep closed duties, recorded SMS submission references, and worker check timelines in one structured record."
  }
];

const FILTERS: Array<{ id: CapabilityCategory; label: string }> = [
  { id: "all", label: "All Features" },
  { id: "sponsor", label: "Sponsor Compliance" },
  { id: "hr", label: "HR & People" },
  { id: "operations", label: "Operations & Audits" }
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
          <span className="label">Built for your compliance team</span>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-ink-brand sm:text-4xl">
            Clear responsibilities for every person on your licence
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
            <span className="label">Platform capabilities</span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-ink-brand sm:text-4xl">
              Everything you need to manage HR and sponsor duties
            </h2>
          </div>

          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter features">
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
