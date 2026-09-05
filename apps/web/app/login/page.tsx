import { LoginForm } from "@/components/LoginForm";

export const metadata = { title: "Sign in — Vince Workforce" };

export default async function LoginPage({
  searchParams
}: { searchParams: Promise<{ mfa?: string }> }) {
  const { mfa } = await searchParams;

  return (
    <main className="min-h-screen grid place-items-center bg-surface-alt px-6">
      <div className="w-full max-w-[380px]">
        <div className="h-1 w-14 rounded-pill bg-grad-silver mb-6" />
        <h1 className="text-2xl font-bold tracking-tight mb-1">Vince Workforce</h1>
        <p className="text-[13px] text-ink-muted mb-7">
          One employee record, three regulators.
        </p>
        <div className="card p-6">
          <LoginForm mfaHint={mfa === "1"} />
        </div>
        <p className="asat mt-5 text-center">
          Protected by two-factor authentication for anyone who can change a record.
        </p>
      </div>
    </main>
  );
}
