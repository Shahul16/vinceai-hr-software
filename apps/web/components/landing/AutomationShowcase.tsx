"use client";

import { useState } from "react";
import { StatePill } from "@/components/StatePill";

type PillarKey = "sync" | "deadlines" | "appendixd";

const MODULES: Array<{
  key: PillarKey;
  title: string;
  subtitle: string;
  panelTitle: string;
  panelDescription: string;
  rows: Array<{ label: string; detail: string; state: "ok" | "warn" | "info" | "critical"; badge: string }>;
}> = [
  {
    key: "sync",
    title: "Cross-Module Change Detection",
    subtitle: "Any change to salary, job duties, work site, or leaving status checks Certificate of Sponsorship rules automatically.",
    panelTitle: "Live CoS & HR Synchronisation",
    panelDescription: "Obligations commit inside the same transaction as the HR update so nothing falls between departments.",
    rows: [
      { label: "Pay vs CoS Divergence Check", detail: "Flags salary shifts immediately in GBP", state: "warn", badge: "10 working days" },
      { label: "10-Day Unauthorised Absence Rule", detail: "Derived from leave ledger automatically", state: "critical", badge: "SMS duty raised" },
      { label: "Location & Hybrid Site Tracking", detail: "Compares live site against CoS address", state: "info", badge: "Monitored" }
    ]
  },
  {
    key: "deadlines",
    title: "4-Nation Working-Day Deadlines",
    subtitle: "Calculates exact 10-working-day worker duties and 20-working-day organisational duties for your nation.",
    panelTitle: "UK Bank-Holiday Deadline Engine",
    panelDescription: "Select England & Wales, Scotland, or Northern Ireland once in Settings — every deadline respects regional holidays.",
    rows: [
      { label: "10 Working Days · Worker Events", detail: "No-shows, early exit, pay/role shifts", state: "warn", badge: "Tracked" },
      { label: "20 Working Days · Organisation Events", detail: "Key Personnel, entity name, TUPE changes", state: "info", badge: "Scheduled" },
      { label: "List B Right-to-Work Follow-Ups", detail: "Employment + 2 year statutory retention", state: "ok", badge: "Protected" }
    ]
  },
  {
    key: "appendixd",
    title: "Inspection-Ready Appendix D Exports",
    subtitle: "Append-only Right-to-Work checks, SMS submission references, and one-click CSV/JSON inspection packs.",
    panelTitle: "UKVI Audit Trail & Export",
    panelDescription: "Every SMS reference recorded by Level 1 Users stays linked to its rule version and timestamped reasoning trace.",
    rows: [
      { label: "Appendix D Inspection Pack", detail: "Export CSV or JSON ledger on demand", state: "ok", badge: "Ready" },
      { label: "Append-Only Check History", detail: "No silent edits or history overwrites", state: "ok", badge: "Immutable" },
      { label: "Sponsor Licence & AO Register", detail: "Track expiry and CoS allocation headroom", state: "info", badge: "Verified" }
    ]
  }
];

export function AutomationShowcase() {
  const [selected, setSelected] = useState<PillarKey>("sync");
  const active = MODULES.find((p) => p.key === selected) ?? MODULES[0]!;

  return (
    <div className="grid gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
      <div>
        <span className="label">Statutory rule engine</span>
        <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-ink-brand sm:text-4xl">
          Every HR update checked against Home Office Part 3 rules
        </h2>
        <p className="mt-4 max-w-[55ch] text-base leading-7 text-ink-muted">
          Instead of relying on static checklists or manual spreadsheets, Vince AI Workforce ties every HR mutation directly to your UKVI reporting obligations.
        </p>

        <div className="mt-7 space-y-3" role="tablist" aria-label="Rule engine modules">
          {MODULES.map((pillar) => {
            const isSelected = pillar.key === selected;
            return (
              <button
                key={pillar.key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelected(pillar.key)}
                className={`w-full rounded-xl border p-5 text-left transition ${
                  isSelected
                    ? "border-ink-brand bg-surface shadow-md"
                    : "border-edge bg-surface/70 hover:border-edge-strong hover:bg-surface"
                }`}
              >
                <div className="text-[16px] font-bold text-ink-brand">{pillar.title}</div>
                <p className="mt-1.5 text-[14px] leading-6 text-ink-muted">{pillar.subtitle}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl border border-edge bg-ink-brand p-6 text-white shadow-elevated sm:p-8">
        <div className="flex items-center justify-between border-b border-white/15 pb-4">
          <h3 className="text-xl font-bold tracking-tight">{active.panelTitle}</h3>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10">
            <svg className="h-5 w-5 text-silver-light" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              {selected === "sync" ? (
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              ) : selected === "deadlines" ? (
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              )}
            </svg>
          </div>
        </div>

        <p className="mt-4 text-[14.5px] leading-6 text-silver-light">{active.panelDescription}</p>

        <div className="mt-6 space-y-3">
          {active.rows.map((row) => (
            <div
              key={row.label}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/[0.06] px-4 py-3.5"
            >
              <div>
                <div className="text-[14.5px] font-semibold text-white">{row.label}</div>
                <div className="mt-0.5 text-[12.5px] text-silver-brand">{row.detail}</div>
              </div>
              <StatePill state={row.state}>{row.badge}</StatePill>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
