import Link from "next/link";
import Image from "next/image";
import { LoginForm } from "@/components/LoginForm";
import { BrandMark } from "@/components/BrandMark";
import { SiteFooter } from "@/components/SiteFooter";
import { isDemoDeployment } from "@/lib/env";

export const metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams
}: { searchParams: Promise<{ mfa?: string; registered?: string; reset?: string; plan?: string }> }) {
  const { mfa, registered, reset, plan } = await searchParams;

  return (
    <main className="min-h-screen bg-surface-warm text-ink-brand">
      <div className="grid min-h-screen lg:grid-cols-[1.05fr_0.95fr]">
        <section className="flex items-center justify-center bg-surface px-6 py-12">
          <div className="w-full max-w-[440px]">
            <BrandMark className="mb-8" />

            <div className="rounded-xl border border-edge bg-surface p-6 shadow-elevated sm:p-8">
              <div className="mb-6">
                <span className="label">Workspace access</span>
                <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink-brand">
                  Welcome back
                </h1>
                <p className="mt-2 text-sm text-ink-muted">
                  Sign in to manage employee records and sponsor reporting duties.
                </p>
                {registered === "1" ? (
                  <p className="mt-4 rounded-md bg-state-okBg px-3 py-2 text-[12.5px] text-state-ok">
                    Your workspace is ready. Sign in to continue.
                  </p>
                ) : null}
                {reset === "1" ? (
                  <p className="mt-4 rounded-md bg-state-okBg px-3 py-2 text-[12.5px] text-state-ok">
                    Your password was updated. Sign in to continue.
                  </p>
                ) : null}
              </div>

              {isDemoDeployment() ? (
                <div className="rounded-md border border-edge bg-state-infoBg p-4 text-[13px] text-state-info">
                  <p className="font-semibold">Interactive demo workspace</p>
                  <p className="mt-1">
                    Sign-in is bypassed in this local demo. Explore and edit sample employees, salaries, RTW checks, and reporting duties freely.
                  </p>
                  <Link className="btn-primary mt-4 inline-flex" href="/dashboard">
                    Open demo workspace
                  </Link>
                </div>
              ) : (
                <LoginForm mfaHint={mfa === "1"} {...(plan ? { planKey: plan } : {})} />
              )}

              <p className="mt-6 text-center text-sm text-ink-muted">
                New to Vince AI Workforce?{" "}
                <Link href="/signup" className="font-semibold text-ink-brand hover:underline">
                  Create workspace
                </Link>
              </p>
            </div>
          </div>
        </section>

        <section className="hidden flex-col justify-between bg-grad-brand text-white lg:flex">
          <div className="flex flex-1 items-center justify-center px-10 py-12">
            <div className="w-full max-w-[460px] text-center">
              <Image
                src="/brand-assets/svg/workforce-app-icon.svg"
                alt="Vince AI Workforce"
                width={72}
                height={72}
                className="mx-auto h-18 w-18 rounded-xl border border-white/15 shadow-lg"
              />

              <div className="mt-7 text-3xl font-extrabold tracking-tight">Vince AI Workforce</div>
              <div className="mt-2 font-mono text-[11px] uppercase tracking-[0.2em] text-silver-brand">
                One employee record · Three regulators
              </div>

              <p className="mt-6 text-base leading-7 text-silver-light">
                Keep HR operations, right-to-work checks and UKVI sponsor duties aligned in one secure portal.
              </p>

              <p className="mt-8 text-sm text-silver-brand">
                Need help?{" "}
                <a className="text-white underline hover:text-silver-light" href="mailto:support@vinceai.co.uk">
                  support@vinceai.co.uk
                </a>
              </p>
            </div>
          </div>
          <SiteFooter dark />
        </section>
      </div>
    </main>
  );
}
