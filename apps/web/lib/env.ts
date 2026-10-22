import { z } from "zod";

/**
 * Environment configuration.
 *
 * WHY THIS IS LAZY, and not a top-level `schema.parse(process.env)`:
 *
 * `next build` imports every route module to collect its metadata. If this
 * file validated at import time, the build would need every production
 * secret to be present — so a deploy on Render (or anywhere) fails at the
 * build step with a stack trace about a missing Stripe key, long before it
 * ever gets near a running server. That is the single most common way a
 * Next.js build dies on a hosting platform.
 *
 * Instead: nothing is read until something actually asks for it, and
 * `assertEnv()` runs once at server startup (see instrumentation.ts) so a
 * genuinely misconfigured deploy still fails fast and loudly — just at boot,
 * where the error is true, rather than at build, where it is not.
 */

const optionalValue = <T extends z.ZodTypeAny>(value: T) =>
  z.preprocess((input) => input === "" ? undefined : input, value.optional());

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DEMO_MODE: z.enum(["true", "false"]).default("false"),
  APP_URL: z.string().url(),

  DATABASE_URL: z.string().min(1),
  DIRECT_DATABASE_URL: optionalValue(z.string().min(1)),

  AUTH_SECRET: z.string().min(32, "AUTH_SECRET must be at least 32 characters"),
  MFA_ENCRYPTION_KEY: z.string().min(1, "MFA_ENCRYPTION_KEY is required"),
  RESEND_API_KEY: optionalValue(z.string().startsWith("re_")),
  RESEND_FROM_EMAIL: optionalValue(z.string().min(3).refine(
    (value) => z.string().email().safeParse(value).success || /^.+\s<[^<>@\s]+@[^<>@\s]+>$/.test(value),
    "RESEND_FROM_EMAIL must be an email address or display name followed by an email address"
  )),

  STRIPE_SECRET_KEY: optionalValue(z.string().startsWith("sk_")),
  STRIPE_WEBHOOK_SECRET: optionalValue(z.string().startsWith("whsec_")),
  STRIPE_PUBLISHABLE_KEY: optionalValue(z.string().startsWith("pk_")),

  // `false` is a valid state before registration. The invoice code branches
  // on it and refuses to issue a VAT invoice without a registration number.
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

export type Env = z.infer<typeof schema>;

/** True while `next build` is collecting route metadata. */
const isBuildPhase = () =>
  process.env["NEXT_PHASE"] === "phase-production-build" ||
  process.env["SKIP_ENV_VALIDATION"] === "1";

/** Placeholders used ONLY during the build phase. They never reach a running
 *  server: assertEnv() re-validates the real environment at startup. */
const BUILD_PLACEHOLDERS: Record<string, string> = {
  APP_URL: "https://build.invalid",
  DATABASE_URL: "postgresql://build:build@localhost:5432/build",
  AUTH_SECRET: "build-phase-placeholder-not-a-real-secret-32",
  MFA_ENCRYPTION_KEY: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
  RESEND_API_KEY: "re_buildphase",
  RESEND_FROM_EMAIL: "VinceAI <noreply@example.test>",
  STRIPE_SECRET_KEY: "sk_test_buildphase",
  STRIPE_WEBHOOK_SECRET: "whsec_buildphase",
  STRIPE_PUBLISHABLE_KEY: "pk_test_buildphase"
};

let cached: Env | null = null;

function load(): Env {
  if (cached) return cached;

  const source = isBuildPhase()
    ? { ...BUILD_PLACEHOLDERS, ...process.env }
    : process.env;

  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const detail = parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(
      `Invalid environment configuration:\n${detail}\n\n` +
      `Set these in your hosting provider's environment settings. ` +
      `See .env.example for the full list.`
    );
  }

  cached = parsed.data;
  if (cached.DEMO_MODE === "false") {
    const missing = ["RESEND_API_KEY", "RESEND_FROM_EMAIL", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "STRIPE_PUBLISHABLE_KEY"]
      .filter((key) => !cached?.[key as keyof Env]);
    if (missing.length > 0) {
      throw new Error(`Missing production integrations: ${missing.join(", ")}. Set DEMO_MODE=true only for a non-billing demo deployment.`);
    }
  }
  return cached;
}

/**
 * Accessed as `env.APP_URL`. The Proxy defers the read so that merely
 * importing a module that mentions `env` costs nothing at build time.
 */
export const env: Env = new Proxy({} as Env, {
  get: (_t, prop: string) => load()[prop as keyof Env],
  has: (_t, prop: string) => prop in load()
});

export const sellerIsVatRegistered = (): boolean => env.SELLER_VAT_REGISTERED === "true";

/**
 * Called once at server startup. Validates the REAL environment and applies
 * the cross-field rules that a schema alone cannot express.
 */
export function assertEnv(): void {
  if (isBuildPhase()) return;
  cached = null;               // never trust a build-phase value at runtime
  const e = load();

  // A live Stripe key outside production, or a test key inside it, is a
  // configuration mistake that costs real money either way.
  if (e.DEMO_MODE === "false" && e.NODE_ENV === "production" && e.STRIPE_SECRET_KEY?.startsWith("sk_test_")) {
    throw new Error("Refusing to start: Stripe TEST key configured in production.");
  }
  if (e.STRIPE_SECRET_KEY?.startsWith("sk_live_") && e.NODE_ENV !== "production") {
    throw new Error("Refusing to start: Stripe LIVE key configured outside production.");
  }
  // Issuing a document that looks like a VAT invoice without a registration
  // number is an offence, so this is a hard failure, not a warning.
  if (e.SELLER_VAT_REGISTERED === "true" && !e.SELLER_VAT_NUMBER) {
    throw new Error(
      "SELLER_VAT_REGISTERED is true but SELLER_VAT_NUMBER is not set — a VAT invoice cannot be issued without it."
    );
  }
  if (e.NODE_ENV === "production" && e.APP_URL.startsWith("http://")) {
    throw new Error("APP_URL must be https in production — session cookies are Secure-only.");
  }
  let mfaKeyBytes: number;
  try {
    mfaKeyBytes = Buffer.from(e.MFA_ENCRYPTION_KEY, "base64").length;
  } catch {
    mfaKeyBytes = 0;
  }
  if (mfaKeyBytes !== 32) {
    throw new Error("MFA_ENCRYPTION_KEY must be a base64-encoded 32-byte key.");
  }
}
