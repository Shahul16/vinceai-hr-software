import { formatMoney } from "@vw/core";
import { getBillingRules } from "@vw/rules";
import { planList, type Plan } from "@vw/billing";
import { AsAt } from "@/components/AsAt";

export const metadata = { title: "Pricing — Vince Workforce" };

/**
 * Published pricing.
 *
 * Five of the top ten UK vendors in this market are quote-only. Publishing
 * a price is itself the differentiator, so this page is a product surface,
 * not marketing collateral — and it renders from the same price book the
 * billing code charges from, so the two cannot drift apart.
 */
export default function PricingPage() {
  const rules = getBillingRules(new Date().toISOString().slice(0, 10));
  const vatRate = rules.ukVatRateBasisPoints.value / 100;
  const plans = planList();
  const groups: Array<{ title: string; blurb: string; keys: Plan["module"][] }> = [
    { title: "Vince Sponsor", blurb: "UKVI licence compliance. Priced per sponsored worker — the unit of risk.", keys: ["sponsor"] },
    { title: "Vince People", blurb: "HR and employment law, priced per employee.", keys: ["people"] },
    { title: "Vince Payroll", blurb: "PAYE, National Insurance and RTI.", keys: ["payroll"] },
    { title: "Workforce Complete", blurb: "All three modules on one employee record.", keys: ["bundle"] }
  ];

  return (
    <main className="max-w-content mx-auto px-6 py-14">
      <div className="h-1 w-16 rounded-pill bg-grad-silver mb-6" />
      <h1 className="text-3xl font-bold tracking-tight mb-2">Pricing</h1>
      <p className="text-ink-muted max-w-[62ch] mb-3">
        All prices exclude VAT and are billed monthly. UK customers pay {vatRate}% VAT;
        non-UK businesses with a verified VAT number are reverse-charged.
      </p>

      <ul className="text-[13px] text-ink-muted mb-10 space-y-1 max-w-[62ch]">
        <li>· <strong className="text-ink">Unlimited admin users</strong> on every tier. We price the risk, not the seat.</li>
        <li>· Billed on units <strong className="text-ink">active in the period</strong> — never peak headcount.</li>
        <li>· <strong className="text-ink">No implementation fee. No exit charge.</strong> Full data export at any time, including after cancellation.</li>
        <li>· {rules.consumerPriceNoticeDays.value} days&apos; notice of any price change.</li>
      </ul>

      {groups.map((g) => (
        <section key={g.title} className="mb-12">
          <h2 className="text-lg font-semibold mb-1">{g.title}</h2>
          <p className="text-[13px] text-ink-muted mb-4">{g.blurb}</p>
          <div className="grid gap-4 md:grid-cols-3">
            {plans.filter((p) => g.keys.includes(p.module)).map((plan) => (
              <div key={plan.key} className="card p-5 flex flex-col">
                <h3 className="font-semibold mb-1">{plan.name}</h3>
                <p className="text-[12.5px] text-ink-muted mb-4">{plan.description}</p>
                <p className="tabular text-2xl font-semibold tracking-tight">
                  {formatMoney(plan.basePence)}
                  <span className="text-sm font-normal text-ink-light"> / month</span>
                </p>
                {plan.perUnitPence > 0 ? (
                  <p className="text-[12.5px] text-ink-muted mt-1 tabular">
                    plus {formatMoney(plan.perUnitPence, { showPence: true })} per{" "}
                    {plan.meteredUnit === "sponsored_worker" ? "sponsored worker" : "employee"} / month
                    {plan.includedUnits > 0 ? ` (first ${plan.includedUnits} included)` : ""}
                  </p>
                ) : plan.includedUnits > 0 ? (
                  <p className="text-[12.5px] text-ink-muted mt-1">
                    Up to {plan.includedUnits} sponsored workers included
                  </p>
                ) : null}
                <ul className="mt-4 space-y-1.5 text-[12.5px] text-ink-muted flex-1">
                  {plan.features.map((f) => (
                    <li key={f} className="flex gap-2">
                      <span aria-hidden="true" className="text-ink-light">·</span>{f}
                    </li>
                  ))}
                </ul>
                <a href={`/signup?plan=${plan.key}`} className="btn-primary mt-5">
                  Start 14-day trial
                </a>
              </div>
            ))}
          </div>
        </section>
      ))}

      <AsAt
        version={rules.version}
        verifiedOn={rules.ukVatRateBasisPoints.verifiedOn}
        sourceUrl={rules.ukVatRateBasisPoints.sourceUrl}
      />
    </main>
  );
}
