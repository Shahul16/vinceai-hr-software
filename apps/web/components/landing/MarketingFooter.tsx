import Link from "next/link";
import Image from "next/image";

export function MarketingFooter() {
  return (
    <footer className="border-t border-white/10 bg-ink-brand text-white">
      <div className="mx-auto max-w-content px-6 py-14">
        <div className="grid gap-10 lg:grid-cols-[1.5fr_0.75fr_0.75fr_1.05fr]">
          <div>
            <div className="flex flex-wrap items-center gap-3.5">
              <Image
                src="/brand-assets/svg/vince-ai-workforce-reversed.svg"
                alt="Vince AI Workforce"
                width={156}
                height={62}
                className="h-11 w-auto"
              />
              <a
                href="https://www.vinceai.co.uk"
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-2 rounded-pill border border-white/20 bg-white/10 px-3 py-1.5 text-[12px] font-semibold text-white transition hover:bg-white/20"
              >
                <Image
                  src="/brand-assets/svg/workforce-mark-reversed.svg"
                  alt="Vince AI"
                  width={16}
                  height={16}
                  className="h-4 w-4"
                />
                <span>Part of Vince AI · vinceai.co.uk ↗</span>
              </a>
            </div>
            <p className="mt-4 max-w-[40ch] text-[14px] leading-6 text-silver-light">
              A specialist UK workforce &amp; sponsor compliance product by{" "}
              <a
                href="https://www.vinceai.co.uk"
                target="_blank"
                rel="noreferrer noopener"
                className="font-semibold text-white underline hover:text-silver-light"
              >
                VINCE AI LTD
              </a>
              .
            </p>
            <p className="mt-3 max-w-[48ch] text-[12.5px] leading-5 text-silver-brand">
              Compliance notice: Independent of GOV.UK and UKVI. Vince AI Workforce calculates working-day SMS deadlines and stores Appendix D evidence; it does not file reports to the Home Office or provide regulated immigration/legal advice (IAA / SRA).
            </p>
          </div>

          <div>
            <div className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-silver-brand">
              Platform
            </div>
            <ul className="mt-4 space-y-2.5 text-[14px] text-white/80">
              <li><Link href="/#about" className="transition hover:text-white">Architecture</Link></li>
              <li><Link href="/#features" className="transition hover:text-white">Rule Engine</Link></li>
              <li><Link href="/#how-it-works" className="transition hover:text-white">Audit Lifecycle</Link></li>
              <li><Link href="/pricing" className="transition hover:text-white">Pricing</Link></li>
              <li><Link href="/#faq" className="transition hover:text-white">FAQ</Link></li>
            </ul>
          </div>

          <div>
            <div className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-silver-brand">
              Workspace
            </div>
            <ul className="mt-4 space-y-2.5 text-[14px] text-white/80">
              <li><Link href="/login" className="transition hover:text-white">Sign in</Link></li>
              <li><Link href="/signup" className="transition hover:text-white">Create account</Link></li>
              <li><Link href="/forgot-password" className="transition hover:text-white">Reset password</Link></li>
              <li>
                <a
                  href="https://www.vinceai.co.uk"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="transition hover:text-white"
                >
                  Vince AI Parent Site ↗
                </a>
              </li>
            </ul>
          </div>

          <div>
            <div className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-silver-brand">
              Company &amp; Social
            </div>
            <ul className="mt-4 space-y-2.5 text-[14px] text-white/80">
              <li>
                <a href="mailto:support@vinceai.co.uk" className="transition hover:text-white hover:underline">
                  support@vinceai.co.uk
                </a>
              </li>
              <li>
                <a href="mailto:hello@vinceai.co.uk" className="transition hover:text-white hover:underline">
                  hello@vinceai.co.uk
                </a>
              </li>
              <li>
                <a
                  href="https://www.linkedin.com/company/vinceai"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="transition hover:text-white hover:underline"
                >
                  LinkedIn · VINCE AI LTD ↗
                </a>
              </li>
              <li className="text-[12.5px] text-silver-brand">
                128 City Road, London, EC1V 2NX, United Kingdom
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-6 text-[12.5px] text-silver-brand sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} VINCE AI LTD · Registered in England &amp; Wales (Company No. 17307271). Part of{" "}
            <a href="https://www.vinceai.co.uk" target="_blank" rel="noreferrer noopener" className="underline hover:text-white">
              vinceai.co.uk
            </a>
            .
          </p>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/privacy" className="transition hover:text-white hover:underline">
              UK GDPR Privacy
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
