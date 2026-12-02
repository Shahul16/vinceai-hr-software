"use client";

import { useState } from "react";
import Link from "next/link";
import { BrandMark } from "./BrandMark";

export interface NavItem {
  href: string;
  label: string;
  group: string;
}

export function ShellMobileNav({
  items,
  groups,
  current
}: {
  items: NavItem[];
  groups: string[];
  current: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="border-b border-edge bg-surface-sunk md:hidden">
      <div className="flex items-center justify-between px-4 py-3">
        <BrandMark compact />
        <button
          type="button"
          className="btn px-3 py-1.5 text-[12px]"
          aria-expanded={open}
          aria-label={open ? "Close navigation" : "Open navigation"}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "Close" : "Menu"}
        </button>
      </div>

      {open ? (
        <nav className="border-t border-edge px-2 py-3" aria-label="Mobile workspace navigation">
          {groups.map((g) => (
            <div key={g} className="mb-2">
              <p className="px-3 pt-2 pb-1 label">{g}</p>
              {items
                .filter((n) => n.group === g)
                .map((n) => (
                  <Link
                    key={n.href}
                    href={n.href}
                    onClick={() => setOpen(false)}
                    aria-current={current === n.href ? "page" : undefined}
                    className={`block rounded-md px-3 py-1.5 text-[13px] ${
                      current === n.href
                        ? "bg-surface-alt font-semibold text-ink-brand"
                        : "text-ink-muted hover:bg-surface-alt hover:text-ink-brand"
                    }`}
                  >
                    {n.label}
                  </Link>
                ))}
            </div>
          ))}
        </nav>
      ) : null}
    </div>
  );
}
