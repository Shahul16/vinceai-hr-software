/**
 * Create every Stripe Product and Price from the price book, and print the
 * environment variables to paste into .env.
 *
 * Run once per Stripe environment (test, then live):
 *   STRIPE_SECRET_KEY=sk_test_... pnpm tsx scripts/stripe-bootstrap.ts
 *
 * The price book in packages/billing/src/plans.ts is the single source of
 * truth; this script projects it into Stripe. Never create a price by hand
 * in the Stripe dashboard — it will drift from what the app charges.
 */
import Stripe from "stripe";
import { planList } from "../packages/billing/src/plans.js";

const key = process.env["STRIPE_SECRET_KEY"];
if (!key) throw new Error("STRIPE_SECRET_KEY is required");
const stripe = new Stripe(key, { apiVersion: "2025-02-24.acacia" });

const isLive = key.startsWith("sk_live_");

async function main() {
  console.log(`Creating products in Stripe ${isLive ? "LIVE" : "TEST"} mode.\n`);
  if (isLive && process.env["I_MEAN_IT"] !== "yes") {
    throw new Error("Refusing to write to LIVE Stripe without I_MEAN_IT=yes");
  }

  const existingProducts = await stripe.products.list({ active: true, limit: 100 });
  const env: string[] = [];

  for (const plan of planList()) {
    const existingProduct = existingProducts.data.find((p) => p.metadata?.["planKey"] === plan.key);
    const product =
      existingProduct ??
      (await stripe.products.create({
        name: `Vince Workforce — ${plan.name}`,
        description: plan.description,
        metadata: { planKey: plan.key, module: plan.module, meteredUnit: plan.meteredUnit }
      }));

    const existingPrices = existingProduct
      ? await stripe.prices.list({ product: product.id, active: true, limit: 100 })
      : { data: [] as Stripe.Price[] };

    // Base: a flat licensed price, charged every period.
    if (plan.basePence > 0) {
      const existingBase = existingPrices.data.find(
        (pr) =>
          pr.currency === "gbp" &&
          pr.unit_amount === plan.basePence &&
          pr.recurring?.usage_type !== "metered" &&
          pr.recurring?.interval === "month"
      );
      const base =
        existingBase ??
        (await stripe.prices.create({
          product: product.id,
          currency: "gbp",
          unit_amount: plan.basePence,
          recurring: { interval: "month" },
          // Prices are stored and advertised EXCLUSIVE of VAT (UK B2B convention).
          tax_behavior: "exclusive",
          nickname: `${plan.name} base`
        }));
      env.push(`${plan.stripeBasePriceEnv}=${base.id}`);
    } else {
      env.push(`${plan.stripeBasePriceEnv}=`);
    }

    // Metered: quantity reported at period end from our own metering, which
    // bills units ACTIVE IN THE PERIOD rather than peak headcount.
    const existingMetered = existingPrices.data.find(
      (pr) =>
        pr.currency === "gbp" &&
        pr.unit_amount === plan.perUnitPence &&
        pr.recurring?.usage_type === "metered" &&
        pr.recurring?.interval === "month"
    );
    const metered =
      existingMetered ??
      (await stripe.prices.create({
        product: product.id,
        currency: "gbp",
        unit_amount: plan.perUnitPence,
        recurring: { interval: "month", usage_type: "metered", aggregate_usage: "last_during_period" },
        tax_behavior: "exclusive",
        nickname: `${plan.name} per ${plan.meteredUnit}`
      }));
    env.push(`${plan.stripeMeteredPriceEnv}=${metered.id}`);

    console.log(`  ✓ ${plan.name}${existingProduct ? " (verified)" : " (created)"}`);
  }

  console.log("\nPaste into .env:\n");
  console.log(env.join("\n"));
}

main().catch((e) => { console.error(e); process.exit(1); });
