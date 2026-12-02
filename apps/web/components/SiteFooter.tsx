import Link from "next/link";

export function SiteFooter({ dark = false }: { dark?: boolean }) {
  return (
    <footer className={dark ? "border-t border-white/15 bg-ink-brand text-white" : "border-t border-edge bg-surface text-ink-brand"}>
      <div className="mx-auto flex max-w-content flex-col gap-3 px-6 py-5 text-[12px] sm:flex-row sm:items-center sm:justify-between">
        <p className={dark ? "text-white/70" : "text-ink-muted"}>
          © {new Date().getFullYear()} VINCE AI LTD (Company No. 17307271 · 128 City Road, London, EC1V 2NX).
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <a
            href="https://linkedin.com/company/vinceai"
            target="_blank"
            rel="noreferrer noopener"
            className={dark ? "text-white/80 hover:text-white hover:underline" : "text-ink-muted hover:text-ink-brand hover:underline"}
          >
            LinkedIn
          </a>
          <a
            href="mailto:support@vinceai.co.uk"
            className={dark ? "text-white/80 hover:text-white hover:underline" : "text-ink-muted hover:text-ink-brand hover:underline"}
          >
            support@vinceai.co.uk
          </a>
          <Link
            href="/pricing"
            className={dark ? "text-white/80 hover:text-white hover:underline" : "text-ink-muted hover:text-ink-brand hover:underline"}
          >
            Pricing
          </Link>
          <Link
            href="/privacy"
            className={dark ? "text-white/80 hover:text-white hover:underline" : "text-ink-muted hover:text-ink-brand hover:underline"}
          >
            Privacy
          </Link>
          <Link
            href="/terms"
            className={dark ? "text-white/80 hover:text-white hover:underline" : "text-ink-muted hover:text-ink-brand hover:underline"}
          >
            Terms
          </Link>
          <Link
            href="/terms#refunds"
            className={dark ? "text-white/80 hover:text-white hover:underline" : "text-ink-muted hover:text-ink-brand hover:underline"}
          >
            Refunds
          </Link>
        </div>
      </div>
    </footer>
  );
}
