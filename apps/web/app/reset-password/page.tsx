import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { ResetPasswordForm } from "@/components/ResetPasswordForm";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata = { title: "Set new password" };

export default async function ResetPasswordPage({
  searchParams
}: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <main className="min-h-screen bg-surface-warm text-ink-brand">
      <div className="mx-auto flex min-h-screen max-w-[480px] items-center px-6 py-12">
        <div className="w-full">
          <BrandMark className="mb-6" />
          <div className="rounded-xl border border-edge bg-surface p-6 shadow-elevated sm:p-8">
            <span className="label">Account recovery</span>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink-brand">
              Set a new password
            </h1>
            <p className="mb-6 mt-2 text-sm text-ink-muted">
              Choose a strong password for your Vince AI Workforce account.
            </p>
            {token ? (
              <ResetPasswordForm token={token} />
            ) : (
              <p className="text-[12.5px] text-state-critical">
                This reset link is missing its token.
              </p>
            )}
            <p className="mt-6 text-center text-sm text-ink-muted">
              <Link href="/login" className="font-semibold text-ink-brand hover:underline">
                Back to sign in
              </Link>
            </p>
          </div>
          <div className="mt-6">
            <SiteFooter />
          </div>
        </div>
      </div>
    </main>
  );
}
