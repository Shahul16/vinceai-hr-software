import { SignupForm } from "@/components/SignupForm";

export const metadata = { title: "Create your account — VinceAI" };

export default function SignupPage() {
  return (
    <main className="min-h-screen bg-[#f4f5f7] text-slate-900">
      <div className="grid min-h-screen lg:grid-cols-[1.05fr_0.95fr]">
        <section className="flex items-center justify-center bg-white px-6 py-12">
          <div className="w-full max-w-[470px]">
            <a href="/" className="mb-8 inline-flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-lg font-black text-white shadow-lg shadow-violet-700/20">V</span>
              <span>
                <span className="block text-[11px] font-semibold uppercase tracking-[0.24em] text-violet-700">VINCEAI</span>
                <span className="block text-[10px] uppercase tracking-[0.18em] text-slate-500">Workforce</span>
              </span>
            </a>
            <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_20px_45px_rgba(15,23,42,0.06)] sm:p-8">
              <h1 className="text-3xl font-black tracking-[-0.06em]">Create your workspace</h1>
              <p className="mt-2 text-sm text-slate-500">Start managing your people and compliance in one place.</p>
              <div className="mt-6"><SignupForm /></div>
              <p className="mt-6 text-center text-sm text-slate-500">Already have an account? <a href="/login" className="font-semibold text-violet-700 hover:underline">Sign in</a></p>
            </div>
          </div>
        </section>
        <section className="relative hidden overflow-hidden bg-gradient-to-br from-[#2D0A5B] via-[#4A1E77] to-[#1F1A51] lg:flex lg:items-center lg:justify-center">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(255,255,255,0.15),transparent_22%),radial-gradient(circle_at_80%_80%,rgba(85,144,255,0.18),transparent_22%)]" />
          <div className="relative z-10 max-w-[480px] px-10 text-center text-white">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-[26px] bg-white/10 text-3xl font-black ring-1 ring-white/15">V</div>
            <h2 className="mt-8 text-4xl font-black tracking-[-0.06em]">A clearer way to run your workforce.</h2>
            <p className="mt-5 text-base leading-7 text-violet-100">Onboard employees, track documents and stay ahead of compliance duties with one secure employee record.</p>
            <div className="mt-8 grid gap-3 text-left text-sm text-slate-200">
              {["One shared employee record", "Expiry alerts and duty tracking", "Secure role-based access"].map((item) => <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3" key={item}>✓ <span className="ml-2">{item}</span></div>)}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
