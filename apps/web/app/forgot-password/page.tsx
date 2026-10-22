import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { ForgotPasswordForm } from "@/components/ForgotPasswordForm";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata = { title: "Forgot password — VinceAI" };

export default function ForgotPasswordPage() {
  return (
    <main className="min-h-screen bg-surface-alt text-ink">
      <div className="mx-auto flex min-h-screen max-w-[480px] items-center px-6 py-12">
        <div className="w-full">
          <BrandMark className="mb-6" />
          <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_20px_45px_rgba(15,23,42,0.06)] sm:p-8">
            <h1 className="text-3xl font-black tracking-[-0.06em]">Reset your password</h1>
            <p className="mt-2 mb-6 text-sm text-slate-500">Enter your work email and we will send a secure reset link.</p>
            <ForgotPasswordForm />
            <p className="mt-6 text-center text-sm text-slate-500"><Link href="/login" className="font-semibold text-ink hover:underline">Back to sign in</Link></p>
          </div>
          <SiteFooter />
        </div>
      </div>
    </main>
  );
}
