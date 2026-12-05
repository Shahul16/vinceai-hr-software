import { redirect } from "next/navigation";
import { BrandMark } from "@/components/BrandMark";
import { MfaEnrolWorkspace } from "@/components/MfaEnrolWorkspace";
import { SiteFooter } from "@/components/SiteFooter";
import { mfaEnrolmentContext } from "@/lib/auth-context";

export const metadata = { title: "Set up two-factor authentication" };
export const dynamic = "force-dynamic";

export default async function MfaEnrolPage({
  searchParams
}: { searchParams: Promise<{ plan?: string }> }) {
  const { plan } = await searchParams;
  const auth = await mfaEnrolmentContext();
  if (!auth.ok) {
    redirect(auth.failure.kind === "mfa_required" ? "/login?mfa=1" : "/login");
  }

  return (
    <main className="min-h-screen flex flex-col justify-between bg-surface-warm text-ink-brand">
      <div className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-[480px]">
          <BrandMark className="mb-8" />
          <div className="rounded-xl border border-edge bg-surface p-6 shadow-elevated sm:p-8">
            <span className="label">Mandatory account protection</span>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink-brand">
              Set up two-factor authentication
            </h1>
            <p className="mt-2 mb-6 text-sm text-ink-muted">
              Add Vince Workforce to your authenticator app (1Password, Google Authenticator, or Microsoft Authenticator).
            </p>
            <MfaEnrolWorkspace {...(plan ? { planKey: plan } : {})} />
          </div>
        </div>
      </div>
      <SiteFooter />
    </main>
  );
}
