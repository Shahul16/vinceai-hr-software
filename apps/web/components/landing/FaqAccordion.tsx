"use client";

import { useState } from "react";

interface FaqItem {
  question: string;
  answer: string;
}

export function FaqAccordion({ items }: { items: FaqItem[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="divide-y divide-edge rounded-xl border border-edge bg-surface shadow-xs">
      {items.map((item, idx) => {
        const isOpen = openIndex === idx;
        return (
          <div key={item.question} className="px-6 py-4">
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpenIndex(isOpen ? null : idx)}
              className="flex min-h-[44px] w-full items-center justify-between gap-4 py-1 text-left"
            >
              <span className="text-[16px] font-bold tracking-tight text-ink-brand">
                {item.question}
              </span>
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-pill border border-edge text-sm font-semibold transition ${
                  isOpen ? "bg-ink-brand text-white" : "bg-surface-alt text-ink-brand"
                }`}
                aria-hidden="true"
              >
                {isOpen ? "−" : "+"}
              </span>
            </button>
            {isOpen ? (
              <p className="mt-2.5 max-w-[65ch] pb-2 pr-8 text-[15px] leading-7 text-ink-muted">
                {item.answer}
              </p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
