import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { ResetPasswordForm } from "@/components/ResetPasswordForm";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata = { title: "Set new password — VinceAI" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <main className="min-h-screen bg-surface-alt text-ink">
      <div className="mx-auto flex min-h-screen max-w-[480px] items-center px-6 py-12">
        <div className="w-full">
          <BrandMark className="mb-6" />
          <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_20px_45px_rgba(15,23,42,0.06)] sm:p-8">
            <h1 className="text-3xl font-black tracking-[-0.06em]">Set a new password</h1>
            <p className="mt-2 mb-6 text-sm text-slate-500">Choose a strong password for your VinceAI account.</p>
            {token ? <ResetPasswordForm token={token} /> : <p className="text-[12.5px] text-state-critical">This reset link is missing its token.</p>}
            <p className="mt-6 text-center text-sm text-slate-500"><Link href="/login" className="font-semibold text-ink hover:underline">Back to sign in</Link></p>
          </div>
          <SiteFooter />
        </div>
      </div>
    </main>
  );
}
