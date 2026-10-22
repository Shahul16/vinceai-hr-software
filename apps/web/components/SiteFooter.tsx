import Link from "next/link";

export function SiteFooter({ dark = false }: { dark?: boolean }) {
  return (
    <footer className={dark ? "border-t border-white/15 bg-ink text-white" : "border-t border-edge bg-surface text-ink"}>
      <div className="mx-auto flex max-w-content flex-col gap-3 px-6 py-6 text-[12px] sm:flex-row sm:items-center sm:justify-between">
        <p className={dark ? "text-white/65" : "text-ink-muted"}>© Vince AI Ltd. Workforce compliance, clearly tracked.</p>
        <div className="flex items-center gap-4">
          <a
            href="https://linkedin.com/company/vinceai"
            target="_blank"
            rel="noreferrer noopener"
            className={dark ? "text-white/80 hover:text-white hover:underline" : "text-ink-muted hover:text-ink hover:underline"}
          >
            LinkedIn
          </a>
          <a href="mailto:support@vinceai.co.uk" className={dark ? "text-white/80 hover:text-white hover:underline" : "text-ink-muted hover:text-ink hover:underline"}>
            support@vinceai.co.uk
          </a>
          <Link href="/pricing" className={dark ? "text-white/80 hover:text-white hover:underline" : "text-ink-muted hover:text-ink hover:underline"}>
            Pricing
          </Link>
        </div>
      </div>
    </footer>
  );
}
