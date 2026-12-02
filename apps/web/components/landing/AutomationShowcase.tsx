"use client";

import { useState } from "react";
import { StatePill } from "@/components/StatePill";

type PillarKey = "documents" | "alerts" | "collaboration";

const PILLARS: Array<{
  key: PillarKey;
  title: string;
  subtitle: string;
  panelTitle: string;
  panelDescription: string;
  rows: Array<{ label: string; detail: string; state: "ok" | "warn" | "info" | "critical"; badge: string }>;
}> = [
  {
    key: "documents",
    title: "Manage Documents",
    subtitle: "Keep passports, visas, contracts and right-to-work files organised in one secure employee record.",
    panelTitle: "Central Employee Document Vault",
    panelDescription: "Every file stays attached to the employee profile with complete check history ready for an audit.",
    rows: [
      { label: "Passport & Visa Copy", detail: "Linked to Certificate of Sponsorship", state: "ok", badge: "Stored" },
      { label: "Signed Employment Contract", detail: "Uploaded during onboarding", state: "ok", badge: "Complete" },
      { label: "Right-to-Work Share Code Check", detail: "Verification PDF saved", state: "info", badge: "Verified" }
    ]
  },
  {
    key: "alerts",
    title: "Get Notified in Advance",
    subtitle: "Receive early reminders before passports, visas, right-to-work checks or sponsor deadlines expire.",
    panelTitle: "Advance Expiry & Deadline Alerts",
    panelDescription: "Deadlines count UK working days accurately so your team has time to act before an expiry.",
    rows: [
      { label: "Visa Permission Renewal", detail: "Reminders sent months in advance", state: "warn", badge: "30d alert" },
      { label: "Passport Expiry Watch", detail: "Tracked automatically per worker", state: "ok", badge: "On track" },
      { label: "Right-to-Work Re-Check", detail: "Escalates before permission ends", state: "critical", badge: "Action due" }
    ]
  },
  {
    key: "collaboration",
    title: "Effective Collaboration",
    subtitle: "Keep HR managers, business directors and employees aligned with shared tasks, leave and notes.",
    panelTitle: "Team Notes, Leave & Approvals",
    panelDescription: "Add unlimited admin users across HR and management at no extra per-seat cost.",
    rows: [
      { label: "New Starter Onboarding Tasks", detail: "Employee uploads documents directly", state: "info", badge: "In progress" },
      { label: "Unplanned Absence Monitoring", detail: "Flags prolonged absence early", state: "warn", badge: "Tracked" },
      { label: "Sponsor Inspection Bundle", detail: "Prepared in one organised view", state: "ok", badge: "Ready" }
    ]
  }
];

export function AutomationShowcase() {
  const [selected, setSelected] = useState<PillarKey>("documents");
  const active = PILLARS.find((p) => p.key === selected) ?? PILLARS[0]!;

  return (
    <div className="grid gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
      <div>
        <span className="label">Sponsor licence management</span>
        <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-ink-brand sm:text-4xl">
          Automate UKVI Sponsor Licence Compliance
        </h2>
        <p className="mt-4 max-w-[55ch] text-base leading-7 text-ink-muted">
          Stop relying on scattered folders and calendar reminders. Keep every sponsor duty, document and expiry date visible in one place.
        </p>

        <div className="mt-7 space-y-3" role="tablist" aria-label="Compliance features">
          {PILLARS.map((pillar) => {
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
              {selected === "documents" ? (
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              ) : selected === "alerts" ? (
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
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
