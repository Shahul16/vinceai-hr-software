import { describe, expect, it, vi } from "vitest";
// Imported from the specific modules rather than the barrel, deliberately:
// these primitives are pure and must stay testable without a database. The
// barrel also exports authenticate() and the session helpers, which need
// Prisma — those are covered by integration tests, not here.
import { needsRehash } from "./password";
import { checkPasswordShape, isBreachedPassword, validatePassword } from "./policy";
import {
  generateMfaSecret, generateRecoveryCodes, hashRecoveryCode, mfaProvisioningUri,
  roleRequiresMfa, verifyRecoveryCode, verifyTotp
} from "./mfa";
import { checkThrottle, MemoryAttemptStore, recordFailure } from "./rate-limit";
import { authenticator } from "otplib";
import { createHash } from "node:crypto";
import { decryptMfaSecret, encryptMfaSecret } from "./mfa-secrets";

describe("password policy", () => {
  it("requires length, not symbol soup", () => {
    expect(checkPasswordShape("Sh0rt!")?.code).toBe("too_short");
    // A long passphrase with no symbols is fine — this is the point.
    expect(checkPasswordShape("correct horse battery staple")).toBeNull();
  });

  it("bounds the input so argon2 cannot be used as a CPU sink", () => {
    expect(checkPasswordShape("a".repeat(257))?.code).toBe("too_long");
  });

  it("rejects a password found in a breach corpus", async () => {
    // The suffix is COMPUTED, not hardcoded. An earlier version of this test
    // pasted a SHA-1 that was not the hash of "password" — the code was right
    // and the fixture was invented. Same class of error as writing a tax rate
    // from memory, which is why nothing in this repo hardcodes a derived value.
    const sha1Suffix = createHash("sha1").update("password").digest("hex").toUpperCase().slice(5);
    const fakeFetch = vi.fn().mockResolvedValue({
      ok: true, text: async () => `${sha1Suffix}:12345\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA:1`
    }) as unknown as typeof fetch;
    expect(await isBreachedPassword("password", fakeFetch)).toBe(true);
  });

  it("does not flag a password absent from the range response", async () => {
    const fakeFetch = vi.fn().mockResolvedValue({
      ok: true, text: async () => "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA:1"
    }) as unknown as typeof fetch;
    expect(await isBreachedPassword("a perfectly fine passphrase", fakeFetch)).toBe(false);
  });

  it("never sends the password itself — only a 5-character hash prefix", async () => {
    const fakeFetch = vi.fn().mockResolvedValue({ ok: true, text: async () => "" }) as unknown as typeof fetch;
    await isBreachedPassword("my secret passphrase", fakeFetch);
    const url = (fakeFetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] as string;
    expect(url).toMatch(/^https:\/\/api\.pwnedpasswords\.com\/range\/[0-9A-F]{5}$/);
    expect(url).not.toContain("secret");
  });

  it("fails OPEN when the breach service is unreachable", async () => {
    const failing = vi.fn().mockRejectedValue(new Error("network down")) as unknown as typeof fetch;
    // A third-party outage must not lock a customer out of compliance records.
    expect(await isBreachedPassword("anything at all here", failing)).toBe(false);
    expect(await validatePassword("a long enough passphrase", failing)).toBeNull();
  });
});

describe("hash parameters", () => {
  it("flags a hash weaker than current parameters for rehash on next login", () => {
    expect(needsRehash("$argon2id$v=19$m=4096,t=1,p=1$abc$def")).toBe(true);
    expect(needsRehash("$argon2id$v=19$m=19456,t=2,p=1$abc$def")).toBe(false);
    expect(needsRehash("not-a-hash")).toBe(true);
  });
});

describe("TOTP", () => {
  const secret = generateMfaSecret();

  it("accepts a current code and formats it tolerantly", () => {
    const code = authenticator.generate(secret);
    expect(verifyTotp(secret, code)).toBe(true);
    expect(verifyTotp(secret, `${code.slice(0, 3)} ${code.slice(3)}`)).toBe(true);
  });

  describe("MFA secret encryption", () => {
    it("round-trips secrets without storing plaintext", () => {
      const previous = process.env["MFA_ENCRYPTION_KEY"];
      process.env["MFA_ENCRYPTION_KEY"] = Buffer.alloc(32, 7).toString("base64");
      try {
        const secret = generateMfaSecret();
        const encrypted = encryptMfaSecret(secret);
        expect(encrypted).not.toContain(secret);
        expect(decryptMfaSecret(encrypted)).toBe(secret);
      } finally {
        if (previous === undefined) delete process.env["MFA_ENCRYPTION_KEY"];
        else process.env["MFA_ENCRYPTION_KEY"] = previous;
      }
    });
  });

  it("rejects anything that is not six digits, without throwing", () => {
    for (const bad of ["", "12345", "1234567", "abcdef", "12 34 5"]) {
      expect(verifyTotp(secret, bad)).toBe(false);
    }
  });

  it("rejects a code generated from a different secret", () => {
    expect(verifyTotp(secret, authenticator.generate(generateMfaSecret()))).toBe(false);
  });

  it("produces a provisioning URI an authenticator app can read", () => {
    const uri = mfaProvisioningUri(secret, "nadia@example.test");
    expect(uri).toMatch(/^otpauth:\/\/totp\//);
    expect(uri).toContain("Vince%20Workforce");
  });
});

describe("recovery codes", () => {
  it("issues distinct, formatted codes", () => {
    const codes = generateRecoveryCodes(10);
    expect(new Set(codes).size).toBe(10);
    for (const c of codes) expect(c).toMatch(/^[0-9A-F]{5}-[0-9A-F]{5}$/);
  });

  it("matches regardless of spacing or case", () => {
    const [code] = generateRecoveryCodes(1);
    const stored = [hashRecoveryCode(code!)];
    expect(verifyRecoveryCode(code!.toLowerCase(), stored)).not.toBeNull();
    expect(verifyRecoveryCode(code!.replace("-", " "), stored)).not.toBeNull();
  });

  it("returns null for an unknown code", () => {
    const stored = generateRecoveryCodes(3).map(hashRecoveryCode);
    expect(verifyRecoveryCode("AAAAA-BBBBB", stored)).toBeNull();
  });
});

describe("roles requiring a second factor", () => {
  it("covers everyone who can discharge an obligation or move money", () => {
    for (const r of ["owner", "admin", "approver", "payroll_operator"]) {
      expect(roleRequiresMfa(r)).toBe(true);
    }
    for (const r of ["read_only", "employee"]) {
      expect(roleRequiresMfa(r)).toBe(false);
    }
  });
});

describe("login throttling", () => {
  it("allows the first attempts, then imposes a progressive delay", async () => {
    const store = new MemoryAttemptStore();
    const key = "login:account:a@b.test";
    expect((await checkThrottle(store, key)).allowed).toBe(true);

    for (let i = 0; i < 2; i++) await recordFailure(store, key);
    expect((await checkThrottle(store, key)).allowed).toBe(true);   // 2 failures: no delay yet

    const third = await recordFailure(store, key);
    expect(third.allowed).toBe(false);
    expect(third.retryAfterMs).toBeGreaterThan(0);
  });

  it("escalates the delay as failures accumulate", async () => {
    const store = new MemoryAttemptStore();
    const key = "login:account:c@d.test";
    let last = 0;
    for (let i = 0; i < 10; i++) {
      const d = await recordFailure(store, key);
      expect(d.retryAfterMs).toBeGreaterThanOrEqual(last);
      last = d.retryAfterMs;
    }
    expect(last).toBeGreaterThanOrEqual(30 * 60_000);
  });

  it("clears on success, so a legitimate user is not punished later", async () => {
    const store = new MemoryAttemptStore();
    const key = "login:account:e@f.test";
    await recordFailure(store, key);
    await recordFailure(store, key);
    await store.delete(key);
    expect((await checkThrottle(store, key)).allowed).toBe(true);
  });

  it("keeps per-account and per-IP counters independent", async () => {
    // Credential stuffing tries one password against many accounts, so it
    // never trips a per-account limit. The IP limiter is what catches it.
    const store = new MemoryAttemptStore();
    for (let i = 0; i < 6; i++) await recordFailure(store, "login:ip:203.0.113.5");
    expect((await checkThrottle(store, "login:ip:203.0.113.5")).allowed).toBe(false);
    expect((await checkThrottle(store, "login:account:untouched@x.test")).allowed).toBe(true);
  });
});
