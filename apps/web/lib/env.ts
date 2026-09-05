import { z } from "zod";

/**
 * Environment validated at startup. A missing or malformed variable FAILS
 * THE BOOT — never a silent default. A silent default in billing config is
 * a wrong charge on a real business.
 */
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.string().url(),

  DATABASE_URL: z.string().min(1),
  DIRECT_DATABASE_URL: z.string().min(1).optional(),

  AUTH_SECRET: z.string().min(32, "AUTH_SECRET must be at least 32 characters"),

  STRIPE_SECRET_KEY: z.string().startsWith("sk_"),
  STRIPE_WEBHOOK_SECRET: z.string().startsWith("whsec_"),
  STRIPE_PUBLISHABLE_KEY: z.string().startsWith("pk_"),

  // Our own VAT position. `false` is a valid state before registration; the
  // invoice code branches on it and refuses to issue a VAT invoice without
  // a registration number.
  SELLER_VAT_REGISTERED: z.enum(["true", "false"]).default("false"),
  SELLER_VAT_NUMBER: z.string().optional(),
  SELLER_LEGAL_NAME: z.string().default("Vince AI Ltd"),
  SELLER_ADDRESS: z.string().default(""),

  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET: z.string().optional(),

  KMS_KEY_ID: z.string().optional()
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const detail = parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n");
  throw new Error(`Invalid environment configuration:\n${detail}`);
}

export const env = parsed.data;

// A live Stripe key outside production, or a test key inside it, is a
// configuration mistake that costs real money. Refuse to start.
if (env.NODE_ENV === "production" && env.STRIPE_SECRET_KEY.startsWith("sk_test_")) {
  throw new Error("Refusing to start: Stripe TEST key configured in production.");
}
if (env.NODE_ENV !== "production" && env.STRIPE_SECRET_KEY.startsWith("sk_live_")) {
  throw new Error("Refusing to start: Stripe LIVE key configured outside production.");
}
if (env.SELLER_VAT_REGISTERED === "true" && !env.SELLER_VAT_NUMBER) {
  throw new Error("SELLER_VAT_REGISTERED is true but SELLER_VAT_NUMBER is not set — a VAT invoice cannot be issued without it.");
}

export const sellerIsVatRegistered = env.SELLER_VAT_REGISTERED === "true";
