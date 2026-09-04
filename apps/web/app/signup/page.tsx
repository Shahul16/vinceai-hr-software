import Link from "next/link";
import { getPlan, type PlanKey } from "@vw/billing";

export const metadata = { title: "Start your trial — Vince Workforce" };

const planKeys = new Set<PlanKey>([
  "sponsor_essential", "sponsor_growth", "sponsor_scale",
  "people_core", "people_complete", "payroll_starter", "payroll_standard",
  "payroll_pro", "bundle_complete"
]);

export default async function SignupPage({
  searchParams
}: { searchParams: Promise<{ plan?: string }> }) {
  const { plan: requestedPlan } = await searchParams;
  const selectedPlan = requestedPlan && planKeys.has(requestedPlan as PlanKey)
    ? getPlan(requestedPlan as PlanKey)
    : null;

  return (
    <main className="max-w-content mx-auto px-6 py-14">
      <div className="h-1 w-16 rounded-pill bg-grad-silver mb-6" />
      <Link className="text-[13px] text-ink-muted underline" href="/pricing">Back to pricing</Link>
      <h1 className="text-3xl font-bold tracking-tight mt-5 mb-2">Start your trial</h1>
      <p className="text-ink-muted max-w-[62ch] mb-8">
        Tell us which Vince Workforce plan you are considering and we will prepare the next step.
      </p>

      <section className="card max-w-xl p-6">
        <p className="label mb-2">Selected plan</p>
        <h2 className="text-lg font-semibold mb-2">{selectedPlan?.name ?? "Choose a plan"}</h2>
        <p className="text-[13px] text-ink-muted mb-6">
          {selectedPlan?.description ?? "Return to pricing to choose the plan that fits your workforce."}
        </p>
        <div className="flex flex-wrap gap-3">
          <Link className="btn-primary" href="/pricing">Review plans</Link>
          <Link className="btn" href="/settings/billing">Open billing</Link>
        </div>
      </section>
    </main>
  );
}