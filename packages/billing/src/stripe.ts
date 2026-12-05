import Stripe from "stripe";

let cached: Stripe | null = null;

export interface StripeEnvPolicyInput {
  NODE_ENV?: string | undefined;
  VERCEL_ENV?: string | undefined;
  STRIPE_TEST_MODE_ONLY?: string | undefined;
}

/**
 * Validates that test and live Stripe keys match the runtime environment:
 * - When `STRIPE_TEST_MODE_ONLY === "true"` or on Vercel Preview (`VERCEL_ENV === "preview"`),
 *   test keys (`sk_test_`) are permitted and live keys (`sk_live_`) are rejected.
 * - In strict production (`NODE_ENV === "production"` and not Preview/test-only),
 *   test keys are rejected so real customers never hit test mode.
 */
export function validateStripeKeyEnvironment(
  key: string,
  runtimeEnv: StripeEnvPolicyInput = process.env
): void {
  const testModeForced =
    runtimeEnv.STRIPE_TEST_MODE_ONLY === "true" ||
    runtimeEnv.VERCEL_ENV === "preview" ||
    runtimeEnv.VERCEL_ENV === "development";
  const isStrictProduction = runtimeEnv.NODE_ENV === "production" && !testModeForced;

  if (key.startsWith("sk_live_") && !isStrictProduction) {
    throw new Error(
      testModeForced
        ? "Refusing to start: a Stripe LIVE key is blocked while test-mode-only is active."
        : "Refusing to start: a Stripe LIVE key is configured outside production."
    );
  }
  if (key.startsWith("sk_test_") && isStrictProduction) {
    throw new Error("Refusing to start: a Stripe TEST key is configured in production.");
  }
}

/** Lazily constructed so importing this package never requires a key. */
export function stripe(): Stripe {
  if (cached) return cached;
  const key = process.env["STRIPE_SECRET_KEY"];
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  validateStripeKeyEnvironment(key, process.env);
  cached = new Stripe(key, { apiVersion: "2025-02-24.acacia", typescript: true });
  return cached;
}

export function priceId(envKey: string): string {
  const v = process.env[envKey];
  if (!v) throw new Error(`Stripe price id missing: ${envKey}. Run scripts/stripe-bootstrap.ts.`);
  return v;
}
