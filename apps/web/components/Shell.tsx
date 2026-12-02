import Link from "next/link";
import Image from "next/image";
import { BrandMark } from "./BrandMark";
import { SiteFooter } from "./SiteFooter";
import { ShellMobileNav, type NavItem } from "./ShellMobileNav";
import { DemoResetButton } from "./DemoResetButton";
import { isDemoDeployment } from "@/lib/env";

const NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", group: "Overview" },
  { href: "/employees", label: "Employees", group: "Vince People" },
  { href: "/workers", label: "Sponsor workers", group: "Vince Sponsor" },
  { href: "/duties", label: "Reporting duties", group: "Vince Sponsor" },
  { href: "/timesheets", label: "Timesheets", group: "Workforce operations" },
  { href: "/leave", label: "Leave", group: "Workforce operations" },
  { href: "/announcements", label: "Announcements", group: "Workforce operations" },
  { href: "/subscription", label: "Subscription", group: "Settings" },
  { href: "/settings", label: "Settings", group: "Settings" }
];

export function Shell({
  children, organisationName, licenceNumber, current
}: {
  children: React.ReactNode;
  organisationName: string;
  licenceNumber?: string;
  current: string;
}) {
  const groups = [...new Set(NAV.map((n) => n.group))];
  const demoMode = isDemoDeployment();

  return (
    <div className="min-h-screen bg-surface-warm">
      <div className="mx-auto min-h-screen max-w-content border-x border-edge bg-surface md:grid md:grid-cols-[224px_1fr]">
        <ShellMobileNav items={NAV} groups={groups} current={current} />

        <nav className="hidden border-r border-edge bg-surface-sunk py-4 md:block" aria-label="Main">
          <div className="mb-2 flex items-center gap-2 border-b border-edge px-4 pb-4">
            <BrandMark compact />
          </div>
          {groups.map((g) => (
            <div key={g}>
              <p className="px-4 pt-3 pb-1 label">{g}</p>
              {NAV.filter((n) => n.group === g).map((n) => (
                <Link
                  key={n.href}
                  href={n.href}
                  aria-current={current === n.href ? "page" : undefined}
                  className={`block border-l-2 px-4 py-1.5 text-[13px] transition-colors ${
                    current === n.href
                      ? "border-l-ink-brand bg-surface-alt font-semibold text-ink-brand"
                      : "border-l-transparent text-ink-muted hover:bg-surface-alt hover:text-ink-brand"
                  }`}
                >
                  {n.label}
                </Link>
              ))}
            </div>
          ))}
        </nav>

        <div className="flex min-w-0 flex-col">
          <header className="flex items-center gap-3 border-b border-edge bg-surface px-5 py-2.5">
            <div className="flex items-center gap-2.5 rounded-md border border-edge-strong bg-surface-sunk px-2.5 py-1">
              <Image
                src="/brand-assets/svg/workforce-app-icon.svg"
                alt=""
                width={22}
                height={22}
                className="h-5 w-5 rounded-sm"
              />
              <div>
                <p className="text-[12.5px] font-semibold leading-tight text-ink-brand">
                  {organisationName}
                </p>
                {licenceNumber ? (
                  <p className="font-mono text-[10px] text-ink-muted">Licence {licenceNumber}</p>
                ) : null}
              </div>
            </div>
            <div className="flex-1" />
            {demoMode ? (
              <span className="rounded-pill border border-edge bg-state-okBg px-2.5 py-1 text-[11.5px] font-semibold text-state-ok">
                Interactive demo
              </span>
            ) : (
              <form action="/api/auth/logout" method="post">
                <button className="btn" type="submit">Sign out</button>
              </form>
            )}
          </header>

          {demoMode ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-edge bg-state-infoBg px-6 py-2 text-[12px] text-state-info">
              <span>
                Interactive demo workspace — sample data only. Add employees, edit salaries, record RTW checks and discharge duties freely.
              </span>
              <DemoResetButton />
            </div>
          ) : null}

          <main className="flex-1 px-6 py-6">{children}</main>
          <SiteFooter />
        </div>
      </div>
    </div>
  );
}
