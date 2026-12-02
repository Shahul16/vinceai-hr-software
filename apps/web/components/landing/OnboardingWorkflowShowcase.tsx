"use client";

import { useState } from "react";
import { StatePill } from "@/components/StatePill";

const STAGES = [
  {
    step: "1",
    short: "Onboard",
    title: "Collect employee and role details once",
    description:
      "Start onboarding by gathering personal details, job title, salary and sponsorship data in one shared profile — no duplicate spreadsheets.",
    cards: [
      { title: "HR & Contract Details", detail: "Start date, role and pay recorded", state: "ok" as const, status: "Ready" },
      { title: "Sponsorship Details", detail: "Certificate of Sponsorship linked", state: "info" as const, status: "Tracked" }
    ]
  },
  {
    step: "2",
    short: "Upload",
    title: "Collect and store mandatory documents",
    description:
      "Gather passports, visas, signed contracts and proof of qualifications in one organised folder attached to the worker's profile.",
    cards: [
      { title: "Right-to-Work Evidence", detail: "Stored with timestamped history", state: "ok" as const, status: "Saved" },
      { title: "Sponsor File Checklist", detail: "Every required document indexed", state: "info" as const, status: "Organised" }
    ]
  },
  {
    step: "3",
    short: "Verify",
    title: "Run Right-to-Work checks and record outcomes",
    description:
      "Log verification checks and schedule follow-up dates automatically whenever a worker holds time-limited permission.",
    cards: [
      { title: "Verification Outcome", detail: "Confirmed with clear check record", state: "ok" as const, status: "Confirmed" },
      { title: "Follow-Up Schedule", detail: "Reminder set before expiry", state: "warn" as const, status: "Scheduled" }
    ]
  },
  {
    step: "4",
    short: "Monitor",
    title: "Stay ahead of dates and sponsor duties",
    description:
      "Vince AI tracks key dates and alerts your team when a document nears expiry or a change requires reporting in the Home Office SMS.",
    cards: [
      { title: "Expiry Tracking", detail: "Passports, visas and RTW monitored", state: "ok" as const, status: "Active" },
      { title: "Sponsor Duty Deadlines", detail: "Working-day deadlines calculated", state: "warn" as const, status: "Tracked" }
    ]
  }
];

export function OnboardingWorkflowShowcase() {
  const [activeIndex, setActiveIndex] = useState(0);
  const current = STAGES[activeIndex] ?? STAGES[0]!;

  return (
    <div className="grid gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
      <div>
        <span className="label">Guided employee lifecycle</span>
        <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-ink-brand sm:text-4xl">
          Managing sponsored employees doesn&apos;t have to be difficult
        </h2>
        <p className="mt-4 max-w-[55ch] text-base leading-7 text-ink-muted">
          Follow a clear four-step process to onboard every employee with the right checks and keep records audit-ready.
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
            <span className="label">Step {current.step}</span>
            <h3 className="mt-1 text-2xl font-extrabold tracking-tight text-ink-brand">
              {current.short}
            </h3>
          </div>
          <span className="text-[12.5px] font-medium text-ink-muted">
            One shared record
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
          <div className="text-[13px] font-bold text-ink-brand">No duplicate data entry</div>
          <p className="mt-1 text-[13.5px] leading-6 text-ink-muted">
            Enter a salary or job change once. Both HR records and sponsor duty reminders stay in sync automatically.
          </p>
        </div>
      </div>
    </div>
  );
}
