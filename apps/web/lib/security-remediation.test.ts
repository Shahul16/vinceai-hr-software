import { describe, expect, it } from "vitest";
import { MemoryAttemptStore, consumeRateLimit } from "@vw/auth";
import { scopedEmployerFilter } from "@vw/db";
import {
  CronNotConfiguredError,
  CronUnauthorizedError,
  verifyCronSecret
} from "@/lib/compliance-cron-service";
import { assertEnv, isCommercialOnboardingEnabled } from "@/lib/env";
import { redactValue, sanitiseLogString } from "@/lib/logger";
import {
  DocumentValidationError,
  MAX_DOCUMENT_BYTES,
  R2NotConfiguredError,
  buildPrivateR2Key,
  createDevMemoryStorage,
  defaultR2Storage,
  detectMimeFromMagicBytes,
  getDevMemoryObject,
  isDevMemoryStorageEnabled,
  validateDocumentPayload,
  verifyDevDownloadToken
} from "@/lib/r2-storage";
import {
  ResendWebhookNotConfiguredError,
  ResendWebhookSignatureError,
  verifyResendWebhook
} from "@/lib/resend-webhook-service";

describe("private R2 document validation & key scoping", () => {
  const validPdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]); // %PDF-1.4
  const htmlSpoof = new TextEncoder().encode("<script>alert(1)</script>");

  it("verifies magic bytes and rejects mismatched/spoofed file types", () => {
    expect(detectMimeFromMagicBytes(validPdf)).toBe("application/pdf");
    expect(detectMimeFromMagicBytes(htmlSpoof)).toBeNull();

    const validated = validateDocumentPayload({
      fileName: "../../Passport Scan (1).pdf",
      declaredMimeType: "application/pdf",
      bytes: validPdf
    });
    expect(validated.mimeType).toBe("application/pdf");
    expect(validated.safeFileName).toBe("Passport_Scan_1_.pdf");
    expect(validated.sha256).toMatch(/^[a-f0-9]{64}$/);

    expect(() =>
      validateDocumentPayload({
        fileName: "fake.pdf",
        declaredMimeType: "application/pdf",
        bytes: htmlSpoof
      })
    ).toThrow(DocumentValidationError);

    expect(() =>
      validateDocumentPayload({
        fileName: "too-big.pdf",
        declaredMimeType: "application/pdf",
        bytes: new Uint8Array(MAX_DOCUMENT_BYTES + 1)
      })
    ).toThrow(DocumentValidationError);
  });

  it("constructs strictly tenant-scoped private R2 keys", () => {
    const key = buildPrivateR2Key({
      organisationId: "org_1",
      employerId: "emp_1",
      employeeId: "worker_1",
      category: "right_to_work",
      safeFileName: "evisa.pdf"
    });
    expect(key).toMatch(/^orgs\/org_1\/employers\/emp_1\/employees\/worker_1\/right_to_work\/.+-evisa\.pdf$/);
  });
});

describe("fixed-window signup & recovery throttling", () => {
  it("enforces quota and returns positive retry-after once exceeded", async () => {
    const store = new MemoryAttemptStore();
    for (let i = 0; i < 3; i++) {
      const d = await consumeRateLimit(store, "forgot:ip:198.51.100.1", { limit: 3, windowMs: 60_000 });
      expect(d.allowed).toBe(true);
    }
    const blocked = await consumeRateLimit(store, "forgot:ip:198.51.100.1", { limit: 3, windowMs: 60_000 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBeGreaterThan(0);
  });
});

describe("cron authentication & Resend webhook fail-closed controls", () => {
  it("fails closed when CRON_SECRET is missing or mismatched", () => {
    expect(() => verifyCronSecret("Bearer abc", undefined)).toThrow(CronNotConfiguredError);
    expect(() => verifyCronSecret(null, "0123456789abcdef")).toThrow(CronUnauthorizedError);
    expect(() => verifyCronSecret("Bearer wrong", "0123456789abcdef")).toThrow(CronUnauthorizedError);
    expect(() => verifyCronSecret("Bearer 0123456789abcdef", "0123456789abcdef")).not.toThrow();
  });

  it("fails closed on Resend webhook verification when secret or headers are invalid", () => {
    expect(() => verifyResendWebhook("{}", {}, undefined)).toThrow(ResendWebhookNotConfiguredError);
    expect(() => verifyResendWebhook("{}", {}, "whsec_dGVzdHNlY3JldA==")).toThrow(ResendWebhookSignatureError);
    expect(() =>
      verifyResendWebhook(
        JSON.stringify({ type: "email.bounced" }),
        { id: "msg_1", timestamp: "1700000000", signature: "v1,invalid" },
        "whsec_dGVzdHNlY3JldA=="
      )
    ).toThrow(ResendWebhookSignatureError);
  });
});

describe("sanitised logging & employer scope filter", () => {
  it("redacts connection strings, API keys, and sensitive keys", () => {
    const msg = "Failed postgres://postgres:SuperSecret123@db.example.com:5432/postgres with sk_live_secretvalue123";
    const cleaned = sanitiseLogString(msg);
    expect(cleaned).not.toContain("SuperSecret123");
    expect(cleaned).not.toContain("sk_live_secretvalue123");

    const redacted = redactValue({
      organisationId: "org_1",
      password: "do-not-leak",
      mfaSecret: "JBSWY3DPEHPK3PXP",
      nested: { shareCode: "123456789" }
    }) as Record<string, unknown>;
    expect(redacted["organisationId"]).toBe("org_1");
    expect(redacted["password"]).toBe("[REDACTED]");
    expect(redacted["mfaSecret"]).toBe("[REDACTED]");
    expect((redacted["nested"] as Record<string, unknown>)["shareCode"]).toBe("[REDACTED]");
  });

  it("restricts employer scope when employerIds is non-empty", () => {
    expect(
      scopedEmployerFilter({ userId: "u1", organisationId: "org1", employerIds: ["e1"], role: "admin" })
    ).toEqual({ organisationId: "org1", id: { in: ["e1"] } });
    expect(
      scopedEmployerFilter({ userId: "u1", organisationId: "org1", employerIds: [], role: "owner" })
    ).toEqual({ organisationId: "org1" });
  });
});

describe("zero-cost commercial freeze and dev memory storage", () => {
  const validPdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);

  it("keeps commercial onboarding disabled by default", () => {
    const prev = process.env["COMMERCIAL_ONBOARDING_ENABLED"];
    try {
      delete process.env["COMMERCIAL_ONBOARDING_ENABLED"];
      expect(isCommercialOnboardingEnabled()).toBe(false);
      process.env["COMMERCIAL_ONBOARDING_ENABLED"] = "true";
      expect(isCommercialOnboardingEnabled()).toBe(true);
    } finally {
      if (prev === undefined) delete process.env["COMMERCIAL_ONBOARDING_ENABLED"];
      else process.env["COMMERCIAL_ONBOARDING_ENABLED"] = prev;
    }
  });

  it("fails closed in production even when DEV_STORAGE_DRIVER=memory is set", async () => {
    const prevDriver = process.env["DEV_STORAGE_DRIVER"];
    const prevNodeEnv = process.env["NODE_ENV"];
    const envMutable = process.env as Record<string, string | undefined>;
    try {
      envMutable["DEV_STORAGE_DRIVER"] = "memory";
      envMutable["NODE_ENV"] = "production";
      expect(isDevMemoryStorageEnabled()).toBe(false);
      await expect(
        defaultR2Storage().putObject({
          key: "orgs/o1/test.pdf",
          body: validPdf,
          contentType: "application/pdf",
          sha256: "abc"
        })
      ).rejects.toBeInstanceOf(R2NotConfiguredError);
    } finally {
      if (prevDriver === undefined) delete envMutable["DEV_STORAGE_DRIVER"];
      else envMutable["DEV_STORAGE_DRIVER"] = prevDriver;
      if (prevNodeEnv === undefined) delete envMutable["NODE_ENV"];
      else envMutable["NODE_ENV"] = prevNodeEnv;
    }
  });

  it("supports signed dev memory upload, verification, and deletion outside production", async () => {
    const envMutable = process.env as Record<string, string | undefined>;
    const prevDriver = envMutable["DEV_STORAGE_DRIVER"];
    const prevNodeEnv = envMutable["NODE_ENV"];
    const prevSecret = envMutable["AUTH_SECRET"];
    try {
      envMutable["DEV_STORAGE_DRIVER"] = "memory";
      envMutable["NODE_ENV"] = "test";
      envMutable["AUTH_SECRET"] = "test-secret-at-least-32-characters-long";

      expect(isDevMemoryStorageEnabled()).toBe(true);
      const adapter = createDevMemoryStorage();
      const key = "orgs/org_1/employers/emp_1/employees/w1/hr/mock.pdf";

      await adapter.putObject({
        key,
        body: validPdf,
        contentType: "application/pdf",
        sha256: "deadbeef"
      });
      expect(getDevMemoryObject(key)?.body).toEqual(validPdf);

      const url = await adapter.getSignedDownloadUrl({
        key,
        fileName: "evisa.pdf",
        contentType: "application/pdf",
        expiresInSeconds: 120
      });
      const devToken = new URL(url).searchParams.get("devToken");
      expect(devToken).toBeTruthy();
      expect(verifyDevDownloadToken(devToken!)?.key).toBe(key);
      expect(verifyDevDownloadToken(`${devToken!}tamper`)).toBeNull();

      await adapter.deleteObject(key);
      expect(getDevMemoryObject(key)).toBeNull();
    } finally {
      if (prevDriver === undefined) delete envMutable["DEV_STORAGE_DRIVER"];
      else envMutable["DEV_STORAGE_DRIVER"] = prevDriver;
      if (prevNodeEnv === undefined) delete envMutable["NODE_ENV"];
      else envMutable["NODE_ENV"] = prevNodeEnv;
      if (prevSecret === undefined) delete envMutable["AUTH_SECRET"];
      else envMutable["AUTH_SECRET"] = prevSecret;
    }
  });

  it("enforces STRIPE_TEST_MODE_ONLY and blocks sk_live_ at assertEnv() startup", () => {
    const envMutable = process.env as Record<string, string | undefined>;
    const saved = {
      NODE_ENV: envMutable["NODE_ENV"],
      APP_URL: envMutable["APP_URL"],
      DATABASE_URL: envMutable["DATABASE_URL"],
      AUTH_SECRET: envMutable["AUTH_SECRET"],
      MFA_ENCRYPTION_KEY: envMutable["MFA_ENCRYPTION_KEY"],
      STRIPE_SECRET_KEY: envMutable["STRIPE_SECRET_KEY"],
      STRIPE_TEST_MODE_ONLY: envMutable["STRIPE_TEST_MODE_ONLY"],
      ALLOW_PUBLIC_DEMO: envMutable["ALLOW_PUBLIC_DEMO"]
    };
    try {
      envMutable["NODE_ENV"] = "production";
      envMutable["APP_URL"] = "https://staging.example.test";
      envMutable["DATABASE_URL"] = "postgresql://vw_app:localpass@127.0.0.1:5432/vw";
      envMutable["AUTH_SECRET"] = "test-secret-at-least-32-characters-long";
      envMutable["MFA_ENCRYPTION_KEY"] = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=";
      envMutable["STRIPE_TEST_MODE_ONLY"] = "true";
      envMutable["ALLOW_PUBLIC_DEMO"] = "false";

      envMutable["STRIPE_SECRET_KEY"] = "sk_test_safe";
      expect(() => assertEnv()).not.toThrow();

      envMutable["STRIPE_SECRET_KEY"] = "sk_live_testonly";
      expect(() => assertEnv()).toThrow(/LIVE key is blocked/i);
    } finally {
      for (const [k, v] of Object.entries(saved)) {
        if (v === undefined) delete envMutable[k];
        else envMutable[k] = v;
      }
    }
  });
});
