import Link from "next/link";
import { BrandMark } from "./BrandMark";
import { SiteFooter } from "./SiteFooter";
import { isDemoDeployment } from "@/lib/env";

const NAV = [
  { href: "/dashboard", label: "Dashboard", group: "Overview" },
  { href: "/employees", label: "Employees", group: "Vince People" },
  { href: "/workers", label: "Sponsor workers", group: "Vince Sponsor" },
  { href: "/duties", label: "Reporting duties", group: "Vince Sponsor" },
  { href: "/timesheets", label: "Timesheets", group: "Workforce operations" },
  { href: "/payslips", label: "Payslips", group: "Workforce operations" },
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
    <div className="min-h-screen bg-surface-alt">
      <div className="max-w-content mx-auto md:grid md:grid-cols-[212px_1fr] bg-surface border-x border-edge min-h-screen">
        <nav className="bg-surface-sunk border-r border-edge py-4" aria-label="Main">
          <div className="flex items-center gap-2 px-4 pb-4 mb-2 border-b border-edge">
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
                  className={`block px-4 py-1.5 text-[13px] border-l-2 ${
                    current === n.href
                      ? "bg-surface-alt text-ink font-semibold border-l-ink"
                      : "text-ink-muted border-l-transparent hover:bg-surface-alt hover:text-ink"
                  }`}
                >
                  {n.label}
                </Link>
              ))}
            </div>
          ))}
        </nav>

        <div className="min-w-0">
          <header className="flex items-center gap-3 px-5 py-2.5 border-b border-edge">
            <div className="flex items-center gap-2 px-2.5 py-1 border border-edge-strong rounded-md bg-surface-sunk">
              <div className="w-5 h-5 rounded-sm bg-grad-silver" aria-hidden="true" />
              <div>
                <p className="text-[12.5px] font-semibold leading-tight">{organisationName}</p>
                {licenceNumber ? (
                  <p className="text-[10px] text-ink-muted font-mono">Licence {licenceNumber}</p>
                ) : null}
              </div>
            </div>
            <div className="flex-1" />
            {demoMode ? <span className="text-[12px] text-ink-muted">Read-only preview</span> : (
              <form action="/api/auth/logout" method="post">
                <button className="btn" type="submit">Sign out</button>
              </form>
            )}
          </header>
          {demoMode ? (
            <div className="border-b border-edge bg-state-infoBg px-6 py-2 text-[12px] text-state-info">
              Demo workspace — sample data only. No real employee records or changes are connected.
            </div>
          ) : null}
          <main className="px-6 py-6">{children}</main>
          <SiteFooter />
        </div>
      </div>
    </div>
  );
}
