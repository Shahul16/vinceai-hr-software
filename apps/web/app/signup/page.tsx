import { SignupForm } from "@/components/SignupForm";
import { planList, type PlanKey } from "@vw/billing";
import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { SiteFooter } from "@/components/SiteFooter";
import { isDemoDeployment } from "@/lib/env";

export const metadata = { title: "Create your account — VinceAI" };

export default async function SignupPage({
  searchParams
}: { searchParams: Promise<{ plan?: string }> }) {
  const { plan } = await searchParams;
  const planKey = planList().some((item) => item.key === plan) ? plan as PlanKey : undefined;
  return (
    <main className="min-h-screen bg-surface-alt text-ink">
      <div className="grid min-h-screen lg:grid-cols-[1.05fr_0.95fr]">
        <section className="flex items-center justify-center bg-white px-6 py-12">
          <div className="w-full max-w-[470px]">
            <BrandMark href="/" className="mb-8" />
            <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_20px_45px_rgba(15,23,42,0.06)] sm:p-8">
              <h1 className="text-3xl font-black tracking-[-0.06em]">Create your workspace</h1>
              <p className="mt-2 text-sm text-slate-500">Start managing your people and compliance in one place.</p>
              {isDemoDeployment() ? (
                <div className="mt-6 rounded-md border border-edge bg-state-infoBg p-4 text-[13px] text-state-info">
                  <p className="font-semibold">Public demo workspace</p>
                  <p className="mt-1">Account creation is disabled in this preview. Explore the read-only sample workspace instead.</p>
                  <Link className="btn-primary mt-4 inline-block" href="/dashboard">Open demo workspace</Link>
                </div>
              ) : <div className="mt-6"><SignupForm {...(planKey ? { planKey } : {})} /></div>}
              <p className="mt-6 text-center text-sm text-slate-500">Already have an account? <Link href="/login" className="font-semibold text-ink hover:underline">Sign in</Link></p>
            </div>
          </div>
        </section>
        <section className="relative hidden overflow-hidden bg-ink lg:flex lg:items-center lg:justify-center">
          <div className="relative z-10 max-w-[480px] px-10 text-center text-white">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-[26px] bg-white/10 text-3xl font-black ring-1 ring-white/15">V</div>
            <h2 className="mt-8 text-4xl font-black tracking-[-0.06em]">A clearer way to run your workforce.</h2>
            <p className="mt-5 text-base leading-7 text-silver">Onboard employees, track documents and stay ahead of compliance duties with one secure employee record.</p>
            <div className="mt-8 grid gap-3 text-left text-sm text-slate-200">
              {["One shared employee record", "Expiry alerts and duty tracking", "Secure role-based access"].map((item) => <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3" key={item}>✓ <span className="ml-2">{item}</span></div>)}
            </div>
            <SiteFooter dark />
          </div>
        </section>
      </div>
    </main>
  );
}
