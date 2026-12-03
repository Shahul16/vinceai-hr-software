import Link from "next/link";
import Image from "next/image";

export function SiteFooter({ dark = false }: { dark?: boolean }) {
  return (
    <footer className={dark ? "border-t border-white/15 bg-ink-brand text-white" : "border-t border-edge bg-surface text-ink-brand"}>
      <div className="mx-auto flex max-w-content flex-col gap-3 px-6 py-5 text-[12px] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <Image
            src={dark ? "/brand-assets/svg/workforce-mark-reversed.svg" : "/brand-assets/svg/workforce-mark.svg"}
            alt="Vince AI"
            width={18}
            height={18}
            className="h-4.5 w-4.5 shrink-0"
          />
          <p className={dark ? "text-white/80" : "text-ink-muted"}>
            © {new Date().getFullYear()} VINCE AI LTD (Co. 17307271 · London EC1V 2NX) · Part of{" "}
            <a
              href="https://www.vinceai.co.uk"
              target="_blank"
              rel="noreferrer noopener"
              className="font-semibold underline"
            >
              www.vinceai.co.uk
            </a>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <a
            href="https://www.linkedin.com/company/vinceai"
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
