import { LoginForm } from "@/components/LoginForm";
import { BrandMark } from "@/components/BrandMark";
import { SiteFooter } from "@/components/SiteFooter";
import { isDemoDeployment } from "@/lib/env";

export const metadata = { title: "Sign in — VinceAI" };

export default async function LoginPage({
  searchParams
}: { searchParams: Promise<{ mfa?: string; registered?: string; reset?: string; plan?: string }> }) {
  const { mfa, registered, reset, plan } = await searchParams;

  return (
    <main className="min-h-screen bg-surface-alt text-ink">
      <div className="grid min-h-screen lg:grid-cols-[1.05fr_0.95fr]">
        <section className="flex items-center justify-center bg-white px-6 py-12">
          <div className="w-full max-w-[430px]">
            <BrandMark className="mb-6" />

            <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_20px_45px_rgba(15,23,42,0.06)] sm:p-8">
              <div className="mb-6">
                <h1 className="text-3xl font-black tracking-[-0.06em] text-slate-900">Welcome back</h1>
                <p className="mt-2 text-sm text-slate-500">Sign in and stay compliant.</p>
                {registered === "1" ? <p className="mt-4 rounded-md bg-state-okBg px-3 py-2 text-[12.5px] text-state-ok">Your workspace is ready. Sign in to continue.</p> : null}
                {reset === "1" ? <p className="mt-4 rounded-md bg-state-okBg px-3 py-2 text-[12.5px] text-state-ok">Your password was updated. Sign in to continue.</p> : null}
              </div>

              {isDemoDeployment() ? (
                <div className="rounded-md border border-edge bg-state-infoBg p-4 text-[13px] text-state-info">
                  <p className="font-semibold">Public demo workspace</p>
                  <p className="mt-1">Sign-in is disabled in this preview. No account or real records are connected.</p>
                  <a className="btn-primary mt-4 inline-block" href="/dashboard">Open demo workspace</a>
                </div>
              ) : <LoginForm mfaHint={mfa === "1"} {...(plan ? { planKey: plan } : {})} />}
            </div>
          </div>
        </section>

        <section className="relative hidden overflow-hidden bg-ink lg:flex lg:items-center lg:justify-center">
          <div className="relative z-10 w-full max-w-[520px] px-10 text-center text-white">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-[26px] bg-white/8 ring-1 ring-white/15 backdrop-blur-md">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-white/15 to-white/5 text-2xl font-black">V</div>
            </div>

            <div className="mt-8 text-4xl font-black tracking-[-0.06em]">VinceAI</div>
            <div className="mt-3 text-sm uppercase tracking-[0.22em] text-silver">Compliance in one place</div>

            <div className="mt-8 text-2xl font-semibold tracking-[-0.04em]">
              UKVI compliance and sponsorship solutions
            </div>

            <p className="mt-8 text-sm text-white/70">Need help? <a className="underline hover:text-white" href="mailto:support@vinceai.co.uk">support@vinceai.co.uk</a></p>
          </div>
          <SiteFooter dark />
        </section>
      </div>
    </main>
  );
}
