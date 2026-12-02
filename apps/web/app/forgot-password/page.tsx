import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { ForgotPasswordForm } from "@/components/ForgotPasswordForm";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <main className="min-h-screen bg-surface-warm text-ink-brand">
      <div className="mx-auto flex min-h-screen max-w-[480px] items-center px-6 py-12">
        <div className="w-full">
          <BrandMark className="mb-6" />
          <div className="rounded-xl border border-edge bg-surface p-6 shadow-elevated sm:p-8">
            <span className="label">Account recovery</span>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink-brand">
              Reset your password
            </h1>
            <p className="mb-6 mt-2 text-sm text-ink-muted">
              Enter your work email and we will send a secure reset link.
            </p>
            <ForgotPasswordForm />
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
