import Stripe from "stripe";

let cached: Stripe | null = null;

/** Lazily constructed so importing this package never requires a key. */
export function stripe(): Stripe {
  if (cached) return cached;
  const key = process.env["STRIPE_SECRET_KEY"];
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  if (process.env["NODE_ENV"] === "production" && key.startsWith("sk_test_")) {
    throw new Error("Refusing to start: a Stripe TEST key is configured in production.");
  }
  if (process.env["NODE_ENV"] !== "production" && key.startsWith("sk_live_")) {
    throw new Error("Refusing to start: a Stripe LIVE key is configured outside production.");
  }
  cached = new Stripe(key, { apiVersion: "2025-02-24.acacia", typescript: true });
  return cached;
}

export function priceId(envKey: string): string {
  const v = process.env[envKey];
  if (!v) throw new Error(`Stripe price id missing: ${envKey}. Run scripts/stripe-bootstrap.ts.`);
  return v;
}
