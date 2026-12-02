"use client";

import { useState } from "react";
import Link from "next/link";
import { formatMoney } from "@vw/core";
import { planList } from "@vw/billing";

export function PricingCards({ dark = false }: { dark?: boolean }) {
  const [yearly, setYearly] = useState(false);
  const plans = planList().filter((plan) => plan.module === "sponsor");

  return (
    <>
      <div className="mb-10 flex flex-wrap items-center justify-center gap-3 text-sm">
        <span className={yearly ? (dark ? "text-silver-brand" : "text-ink-muted") : "font-semibold"}>
          Monthly
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={yearly}
          aria-label="Toggle yearly pricing"
          onClick={() => setYearly((value) => !value)}
          className={`relative h-7 w-12 rounded-pill transition-colors ${
            dark
              ? yearly
                ? "bg-white"
                : "bg-white/25"
              : yearly
                ? "bg-ink-brand"
                : "bg-edge-strong"
          }`}
        >
          <span
            className={`absolute top-1 h-5 w-5 rounded-pill transition-transform ${
              dark ? (yearly ? "bg-ink-brand" : "bg-white") : "bg-white"
            } ${yearly ? "translate-x-6" : "translate-x-1"}`}
          />
        </button>
        <span className={yearly ? "font-semibold" : dark ? "text-silver-brand" : "text-ink-muted"}>
          Yearly
        </span>
        <span
          className={`rounded-pill px-3 py-1 text-[11px] font-semibold ${
            dark ? "bg-white/10 text-silver-light" : "border border-edge bg-surface-alt text-ink-brand"
          }`}
        >
          2 months free on annual
        </span>
      </div>

      {yearly ? (
        <p className={`-mt-6 mb-8 text-center text-[12.5px] ${dark ? "text-silver-brand" : "text-ink-muted"}`}>
          Annual invoicing is arranged via{" "}
          <a href="mailto:support@vinceai.co.uk" className="underline">support@vinceai.co.uk</a>
          ; online self-serve checkout bills monthly.
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        {plans.map((plan, index) => {
          const price = yearly ? plan.annualBasePence : plan.basePence;
          const isFeatured = index === 1;
          return (
            <div
              key={plan.key}
              className={`relative flex flex-col justify-between overflow-hidden rounded-xl border p-7 transition ${
                dark
                  ? isFeatured
                    ? "border-white/40 bg-white/[0.09] text-white shadow-elevated"
                    : "border-white/15 bg-white/[0.04] text-white hover:border-white/30"
                  : isFeatured
                    ? "border-ink-brand bg-surface text-ink-brand shadow-elevated"
                    : "border-edge bg-surface text-ink-brand shadow-xs hover:border-edge-strong"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`inline-flex rounded-pill px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] ${
                      dark ? "bg-white/10 text-silver-light" : "bg-surface-alt text-ink-brand"
                    }`}
                  >
                    {plan.name}
                  </span>
                  {isFeatured ? (
                    <span
                      className={`rounded-pill px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.12em] ${
                        dark ? "bg-white text-ink-brand" : "bg-ink-brand text-white"
                      }`}
                    >
                      Most popular
                    </span>
                  ) : null}
                </div>

                <div className="mt-7 flex items-baseline gap-2">
                  <span className="text-4xl font-extrabold tracking-tight tabular sm:text-5xl">
                    {price === undefined ? "—" : formatMoney(price)}
                  </span>
                  <span className={`text-sm ${dark ? "text-silver-brand" : "text-ink-muted"}`}>
                    / {yearly ? "year" : "month"} ex-VAT
                  </span>
                </div>

                <p className={`mt-2.5 text-[14px] ${dark ? "text-silver-light" : "text-ink-muted"}`}>
                  {plan.description}
                </p>

                <ul className={`mt-6 space-y-3 border-t pt-6 ${dark ? "border-white/10" : "border-edge"}`}>
                  {plan.features.map((feature) => (
                    <li
                      key={feature}
                      className={`flex items-start gap-3 text-[14px] ${
                        dark ? "text-white/90" : "text-ink-soft"
                      }`}
                    >
                      <svg
                        className={`mt-0.5 h-4 w-4 shrink-0 ${dark ? "text-silver-light" : "text-ink-brand"}`}
                        viewBox="0 0 20 20"
                        fill="currentColor"
                        aria-hidden="true"
                      >
                        <path
                          fillRule="evenodd"
                          d="M16.704 5.29a1 1 0 010 1.42l-7.5 7.5a1 1 0 01-1.414 0l-3.5-3.5a1 1 0 011.414-1.42L8.5 12.086l6.793-6.796a1 1 0 011.411 0z"
                          clipRule="evenodd"
                        />
                      </svg>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href={`/signup?plan=${plan.key}`}
                className={`mt-8 inline-flex min-h-[44px] w-full items-center justify-center rounded-pill px-5 py-3 text-[14px] font-semibold transition ${
                  dark
                    ? isFeatured
                      ? "bg-white text-ink-brand hover:bg-silver-light"
                      : "border border-white/25 bg-white/10 text-white hover:bg-white/15"
                    : isFeatured
                      ? "bg-ink-brand text-white hover:bg-ink-soft"
                      : "border border-edge-strong bg-surface-sunk text-ink-brand hover:bg-surface-alt"
                }`}
              >
                Start 14-day free trial
              </Link>
            </div>
          );
        })}
      </div>
    </>
  );
}
