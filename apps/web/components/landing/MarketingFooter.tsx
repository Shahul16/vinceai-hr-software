import Link from "next/link";
import Image from "next/image";

export function MarketingFooter() {
  return (
    <footer className="border-t border-white/10 bg-ink-brand text-white">
      <div className="mx-auto max-w-content px-6 py-14">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_0.8fr_0.8fr_1fr]">
          <div>
            <Image
              src="/brand-assets/svg/vince-ai-workforce-reversed.svg"
              alt="Vince AI Workforce"
              width={160}
              height={63}
              className="h-12 w-auto"
            />
            <p className="mt-4 max-w-[36ch] text-[14px] leading-6 text-silver-light">
              People and AI, working together. One shared employee record for HR operations and UKVI sponsor compliance.
            </p>
            <p className="mt-4 max-w-[44ch] text-[12.5px] leading-5 text-silver-brand">
              Vince AI Workforce prepares reminders, deadlines and audit evidence for your team to report in the Home Office SMS. It does not submit directly to the Home Office or give legal advice.
            </p>
          </div>

          <div>
            <div className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-silver-brand">
              Product
            </div>
            <ul className="mt-4 space-y-2.5 text-[14px] text-white/80">
              <li><Link href="/#about" className="transition hover:text-white">About</Link></li>
              <li><Link href="/#features" className="transition hover:text-white">Features</Link></li>
              <li><Link href="/#how-it-works" className="transition hover:text-white">How It Works</Link></li>
              <li><Link href="/pricing" className="transition hover:text-white">Pricing</Link></li>
              <li><Link href="/#faq" className="transition hover:text-white">FAQ</Link></li>
            </ul>
          </div>

          <div>
            <div className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-silver-brand">
              Account
            </div>
            <ul className="mt-4 space-y-2.5 text-[14px] text-white/80">
              <li><Link href="/login" className="transition hover:text-white">Sign in</Link></li>
              <li><Link href="/signup" className="transition hover:text-white">Register Now</Link></li>
              <li><Link href="/forgot-password" className="transition hover:text-white">Reset password</Link></li>
            </ul>
          </div>

          <div>
            <div className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-silver-brand">
              Contact
            </div>
            <ul className="mt-4 space-y-2.5 text-[14px] text-white/80">
              <li>
                <a href="mailto:support@vinceai.co.uk" className="transition hover:text-white hover:underline">
                  support@vinceai.co.uk
                </a>
              </li>
              <li>
                <a
                  href="https://linkedin.com/company/vinceai"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="transition hover:text-white hover:underline"
                >
                  LinkedIn · Vince AI Ltd
                </a>
              </li>
              <li className="text-[13px] text-silver-brand">
                128 City Road, London, EC1V 2NX, United Kingdom
              </li>
              <li className="text-[13px] text-silver-brand">
                UK-based support · Mon–Fri
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-6 text-[12.5px] text-silver-brand sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} VINCE AI LTD · Registered in England and Wales (Company No. 17307271).</p>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/privacy" className="transition hover:text-white hover:underline">
              Privacy Notice
            </Link>
            <Link href="/terms" className="transition hover:text-white hover:underline">
              Terms of Service
            </Link>
            <Link href="/terms#refunds" className="transition hover:text-white hover:underline">
              Refund Policy
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
