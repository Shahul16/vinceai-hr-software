import { LoginForm } from "@/components/LoginForm";

export const metadata = { title: "Sign in — VinceAI" };

export default async function LoginPage({
  searchParams
}: { searchParams: Promise<{ mfa?: string; registered?: string }> }) {
  const { mfa, registered } = await searchParams;

  return (
    <main className="min-h-screen bg-[#f4f5f7] text-slate-900">
      <div className="grid min-h-screen lg:grid-cols-[1.05fr_0.95fr]">
        <section className="flex items-center justify-center bg-white px-6 py-12">
          <div className="w-full max-w-[430px]">
            <div className="mb-6 inline-flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-lg font-black text-white shadow-lg shadow-violet-700/20">
                V
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-violet-700">VINCEAI</div>
                <div className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Workforce</div>
              </div>
            </div>

            <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_20px_45px_rgba(15,23,42,0.06)] sm:p-8">
              <div className="mb-6">
                <h1 className="text-3xl font-black tracking-[-0.06em] text-slate-900">Welcome back</h1>
                <p className="mt-2 text-sm text-slate-500">Sign in and stay compliant.</p>
                {registered === "1" ? <p className="mt-4 rounded-md bg-state-okBg px-3 py-2 text-[12.5px] text-state-ok">Your workspace is ready. Sign in to continue.</p> : null}
              </div>

              <LoginForm mfaHint={mfa === "1"} />
            </div>
          </div>
        </section>

        <section className="relative hidden overflow-hidden bg-gradient-to-br from-[#2D0A5B] via-[#4A1E77] to-[#1F1A51] lg:flex lg:items-center lg:justify-center">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(255,255,255,0.15),transparent_22%),radial-gradient(circle_at_80%_80%,rgba(85,144,255,0.18),transparent_22%)]" />
          <div className="relative z-10 w-full max-w-[520px] px-10 text-center text-white">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-[26px] bg-white/8 ring-1 ring-white/15 backdrop-blur-md">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-white/15 to-white/5 text-2xl font-black">V</div>
            </div>

            <div className="mt-8 text-4xl font-black tracking-[-0.06em]">VinceAI</div>
            <div className="mt-3 text-sm uppercase tracking-[0.22em] text-violet-100">Compliance in one place</div>

            <div className="mt-8 text-2xl font-semibold tracking-[-0.04em]">
              UKVI compliance and sponsorship solutions
            </div>

            <div className="mt-8 flex items-center justify-center gap-4 text-xl">
              {[
                "f",
                "in",
                "◎",
                "▶"
              ].map((item, index) => (
                <div key={item + index} className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/15 bg-white/8 text-lg font-bold shadow-lg shadow-violet-950/20">
                  {item}
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
