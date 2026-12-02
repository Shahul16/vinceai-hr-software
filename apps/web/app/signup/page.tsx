import Link from "next/link";
import Image from "next/image";
import { SignupForm } from "@/components/SignupForm";
import { planList, type PlanKey } from "@vw/billing";
import { BrandMark } from "@/components/BrandMark";
import { SiteFooter } from "@/components/SiteFooter";
import { isDemoDeployment } from "@/lib/env";

export const metadata = { title: "Create your account" };

export default async function SignupPage({
  searchParams
}: { searchParams: Promise<{ plan?: string }> }) {
  const { plan } = await searchParams;
  const planKey = planList().some((item) => item.key === plan) ? (plan as PlanKey) : undefined;

  return (
    <main className="min-h-screen bg-surface-warm text-ink-brand">
      <div className="grid min-h-screen lg:grid-cols-[1.05fr_0.95fr]">
        <section className="flex items-center justify-center bg-surface px-6 py-12">
          <div className="w-full max-w-[470px]">
            <BrandMark href="/" className="mb-8" />
            <div className="rounded-xl border border-edge bg-surface p-6 shadow-elevated sm:p-8">
              <span className="label">Onboarding</span>
              <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink-brand">
                Create your workspace
              </h1>
              <p className="mt-2 text-sm text-ink-muted">
                Start your 14-day free trial and manage people and sponsor compliance in one place.
              </p>
              {isDemoDeployment() ? (
                <div className="mt-6 rounded-md border border-edge bg-state-infoBg p-4 text-[13px] text-state-info">
                  <p className="font-semibold">Interactive demo workspace</p>
                  <p className="mt-1">
                    Account registration is bypassed in this local demo. Jump straight into the editable sample workspace to test all features.
                  </p>
                  <Link className="btn-primary mt-4 inline-flex" href="/dashboard">
                    Open demo workspace
                  </Link>
                </div>
              ) : (
                <div className="mt-6">
                  <SignupForm {...(planKey ? { planKey } : {})} />
                </div>
              )}
              <p className="mt-6 text-center text-sm text-ink-muted">
                Already have an account?{" "}
                <Link href="/login" className="font-semibold text-ink-brand hover:underline">
                  Sign in
                </Link>
              </p>
            </div>
          </div>
        </section>

        <section className="hidden flex-col justify-between bg-grad-brand text-white lg:flex">
          <div className="flex flex-1 items-center justify-center px-10 py-12">
            <div className="w-full max-w-[480px] text-center">
              <Image
                src="/brand-assets/svg/workforce-app-icon.svg"
                alt="Vince AI Workforce"
                width={72}
                height={72}
                className="mx-auto h-18 w-18 rounded-xl border border-white/15 shadow-lg"
              />
              <h2 className="mt-7 text-3xl font-extrabold tracking-tight sm:text-4xl">
                A clearer way to run your workforce.
              </h2>
              <p className="mt-4 text-base leading-7 text-silver-light">
                Onboard employees, track documents and stay ahead of compliance duties with one secure employee record.
              </p>
              <div className="mt-8 grid gap-3 text-left text-sm text-white/90">
                {[
                  "One shared employee record across HR and Sponsorship",
                  "Working-day expiry alerts and UKVI duty tracking",
                  "Unlimited admin users with role-based MFA access"
                ].map((item) => (
                  <div
                    className="flex items-center gap-3 rounded-lg border border-white/15 bg-white/[0.06] px-4 py-3"
                    key={item}
                  >
                    <svg className="h-4 w-4 shrink-0 text-silver-light" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                      <path fillRule="evenodd" d="M16.704 5.29a1 1 0 010 1.42l-7.5 7.5a1 1 0 01-1.414 0l-3.5-3.5a1 1 0 011.414-1.42L8.5 12.086l6.793-6.796a1 1 0 011.411 0z" clipRule="evenodd" />
                    </svg>
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <SiteFooter dark />
        </section>
      </div>
    </main>
  );
}
