import { describe, expect, it } from "vitest";
import { MemoryAttemptStore, consumeRateLimit } from "@vw/auth";
import { scopedEmployerFilter } from "@vw/db";
import {
  CronNotConfiguredError,
  CronUnauthorizedError,
  verifyCronSecret
} from "@/lib/compliance-cron-service";
import { redactValue, sanitiseLogString } from "@/lib/logger";
import {
  DocumentValidationError,
  MAX_DOCUMENT_BYTES,
  buildPrivateR2Key,
  detectMimeFromMagicBytes,
  validateDocumentPayload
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
