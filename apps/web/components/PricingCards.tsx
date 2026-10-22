"use client";

import { useState } from "react";
import { formatMoney } from "@vw/core";
import { planList } from "@vw/billing";

export function PricingCards({ dark = false }: { dark?: boolean }) {
  const [yearly, setYearly] = useState(false);
  const plans = planList().filter((plan) => plan.module === "sponsor");

  return (
    <>
      <div className="mb-8 flex items-center justify-center gap-3 text-sm">
        <span className={yearly ? "text-slate-400" : "font-semibold"}>Monthly</span>
        <button
          type="button"
          role="switch"
          aria-checked={yearly}
          aria-label="Toggle yearly pricing"
          onClick={() => setYearly((value) => !value)}
          className={`relative h-7 w-12 rounded-full ${dark ? (yearly ? "bg-white/80" : "bg-white/30") : yearly ? "bg-ink" : "bg-slate-300"}`}
        >
          <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-transform ${yearly ? "translate-x-6" : "translate-x-1"}`} />
        </button>
        <span className={yearly ? "font-semibold" : "text-slate-400"}>Yearly</span>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        {plans.map((plan, index) => {
          const price = yearly ? plan.annualBasePence : plan.basePence;
          return (
            <div key={plan.key} className={`relative flex flex-col overflow-hidden rounded-[30px] border p-6 ${dark ? "border-white/15 bg-white/5 text-white" : "border-edge bg-white text-ink"} ${index === 1 ? `ring-2 ${dark ? "ring-white/40" : "ring-ink/15"} shadow-2xl` : ""}`}>
              {index === 1 ? <span className={`absolute right-5 top-5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] ${dark ? "bg-white text-ink" : "bg-ink text-white"}`}>Popular</span> : null}
              <div className={`inline-flex w-fit rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] ${dark ? "bg-white/10 text-silver" : "bg-surface-alt text-ink-muted"}`}>{plan.name}</div>
              <div className="mt-7 flex items-end gap-2">
                <span className="text-5xl font-black tracking-[-0.06em]">{price === undefined ? "—" : formatMoney(price)}</span>
                <span className={`text-sm ${dark ? "text-slate-300" : "text-slate-500"}`}>/ {yearly ? "year" : "month"}</span>
              </div>
              <div className={`mt-2 text-sm ${dark ? "text-slate-300" : "text-slate-500"}`}>{plan.description}</div>
              <div className="mt-6 space-y-3">
                {plan.features.map((feature) => <div key={feature} className={`flex items-center gap-3 ${dark ? "text-slate-200" : "text-ink-soft"}`}><span className={`inline-block h-2.5 w-2.5 rounded-full ${dark ? "bg-silver" : "bg-ink"}`} />{feature}</div>)}
              </div>
              <a href={`/signup?plan=${plan.key}`} className={`mt-8 inline-flex w-full items-center justify-center rounded-full px-5 py-3 text-sm font-semibold ${dark ? "bg-white/10 text-white hover:bg-white/15" : "bg-ink text-white hover:bg-ink-soft"}`}>Get started</a>
            </div>
          );
        })}
      </div>
    </>
  );
}
