"use client";

import { useState } from "react";
import { StatePill } from "@/components/StatePill";

const STAGES = [
  {
    step: "1",
    short: "Record",
    title: "Capture employment & CoS terms in one ledger",
    description:
      "Log personal details, salary, contract type, SOC code, and Certificate of Sponsorship terms together — eliminating drift between payroll and sponsor files.",
    cards: [
      { title: "Single Employee Profile", detail: "Employment & CoS baseline paired", state: "ok" as const, status: "Authoritative" },
      { title: "Written Particulars Ready", detail: "ERA 1996 day-one schedule checked", state: "info" as const, status: "Tracked" }
    ]
  },
  {
    step: "2",
    short: "Assess",
    title: "Compute Section 15 Right-to-Work excuses",
    description:
      "Record online share code, IDSP digital check, or manual document checks. List A and List B follow-up windows and +2 year retention dates calculate automatically.",
    cards: [
      { title: "Append-Only Check History", detail: "New checks supersede without erasing", state: "ok" as const, status: "Immutable" },
      { title: "Time-Limited Follow-Up", detail: "Scheduled before visa expiry", state: "warn" as const, status: "Protected" }
    ]
  },
  {
    step: "3",
    short: "Compute",
    title: "Derive 10-day & 20-day SMS reporting duties",
    description:
      "When pay diverges from CoS, absence crosses 10 consecutive working days, or role/location changes, your UK 4-nation bank-holiday clock starts immediately.",
    cards: [
      { title: "SMS Filing Preparation", detail: "Change trace & CoS comparison ready", state: "warn" as const, status: "10 working days" },
      { title: "Submission Evidence", detail: "Store UKVI SMS confirmation reference", state: "ok" as const, status: "Audit-logged" }
    ]
  },
  {
    step: "4",
    short: "Export",
    title: "Produce Appendix D inspection packs on demand",
    description:
      "When a compliance officer requests records, download a timestamped CSV or JSON audit ledger containing RTW history, salary reconciliation, and closed SMS duties.",
    cards: [
      { title: "Appendix D CSV & JSON", detail: "Instant inspection bundle download", state: "ok" as const, status: "Exportable" },
      { title: "Licence & AO Oversight", detail: "CoS headroom and key personnel active", state: "info" as const, status: "Visible" }
    ]
  }
];

export function OnboardingWorkflowShowcase() {
  const [activeIndex, setActiveIndex] = useState(0);
  const current = STAGES[activeIndex] ?? STAGES[0]!;

  return (
    <div className="grid gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
      <div>
        <span className="label">Audit-first lifecycle</span>
        <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-ink-brand sm:text-4xl">
          From first hire to unannounced Home Office inspection
        </h2>
        <p className="mt-4 max-w-[55ch] text-base leading-7 text-ink-muted">
          Follow a structured UK compliance lifecycle so every HR change, Right-to-Work check, and SMS filing leaves clean evidence behind.
        </p>

        <div className="mt-8 space-y-3">
          {STAGES.map((stage, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={stage.step}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`flex min-h-[64px] w-full items-center gap-4 rounded-xl border px-4 py-3.5 text-left transition ${
                  active
                    ? "border-ink-brand bg-ink-brand text-white shadow-md"
                    : "border-edge bg-surface text-ink-brand hover:border-edge-strong hover:bg-surface-sunk"
                }`}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-pill text-sm font-bold ${
                    active ? "bg-white text-ink-brand" : "bg-surface-alt text-ink-brand"
                  }`}
                >
                  {stage.step}
                </span>
                <div>
                  <div className="text-[15.5px] font-bold">
                    {stage.step}. {stage.short}
                  </div>
                  <div className={`text-[13px] ${active ? "text-silver-light" : "text-ink-muted"}`}>
                    {stage.title}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl border border-edge bg-surface p-6 shadow-elevated sm:p-8">
        <div className="flex items-center justify-between border-b border-edge pb-4">
          <div>
            <span className="label">Stage {current.step}</span>
            <h3 className="mt-1 text-2xl font-extrabold tracking-tight text-ink-brand">
              {current.short}
            </h3>
          </div>
          <span className="text-[12.5px] font-medium text-ink-muted">
            Appendix D aligned
          </span>
        </div>

        <p className="mt-4 text-[15px] leading-7 text-ink-muted">{current.description}</p>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {current.cards.map((card) => (
            <div key={card.title} className="rounded-lg border border-edge bg-surface-sunk p-4">
              <div className="flex items-center justify-between gap-2">
                <StatePill state={card.state}>{card.status}</StatePill>
              </div>
              <p className="mt-3 text-[14.5px] font-bold text-ink-brand">{card.title}</p>
              <p className="mt-1 text-[13px] text-ink-muted">{card.detail}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 rounded-lg border border-edge bg-surface-warm p-4">
          <div className="text-[13px] font-bold text-ink-brand">Transactional safety guarantee</div>
          <p className="mt-1 text-[13.5px] leading-6 text-ink-muted">
            Updates to employee salary, role, or unauthorised absence commit together with any triggered reporting obligations — preventing unmonitored HR changes.
          </p>
        </div>
      </div>
    </div>
  );
}
