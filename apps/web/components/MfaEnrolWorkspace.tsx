"use client";

import { useState } from "react";
import Link from "next/link";

export function MfaEnrolWorkspace({ planKey }: { planKey?: string }) {
  const [secret, setSecret] = useState<string | null>(null);
  const [provisioningUri, setProvisioningUri] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function startEnrolment() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/mfa/enrol", { method: "GET", cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as {
        secret?: string;
        provisioningUri?: string;
        detail?: string;
      };
      if (!res.ok || !data.secret || !data.provisioningUri) {
        setError(data.detail ?? `Unable to start MFA enrolment (HTTP ${res.status}).`);
        return;
      }
      setSecret(data.secret);
      setProvisioningUri(data.provisioningUri);
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmEnrolment(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/mfa/enrol", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ totpCode })
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        recoveryCodes?: string[];
        detail?: string;
      };
      if (!res.ok || !data.recoveryCodes) {
        setError(data.detail ?? "Verification failed. Check your 6-digit authenticator code.");
        return;
      }
      setRecoveryCodes(data.recoveryCodes);
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (recoveryCodes) {
    const loginHref = `/login?mfa=1&enrolled=1${planKey ? `&plan=${encodeURIComponent(planKey)}` : ""}`;
    return (
      <div className="space-y-5">
        <div className="rounded-md border border-state-ok/30 bg-state-okBg p-4 text-[13px] text-state-ok">
          Two-factor authentication is now enabled. Store these single-use recovery codes somewhere secure—they will never be displayed again.
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-lg border border-edge bg-surface-subtle p-4 font-mono text-[13px]">
          {recoveryCodes.map((code) => (
            <div key={code} className="rounded border border-edge bg-surface px-2.5 py-1.5 text-center">
              {code}
            </div>
          ))}
        </div>

        <Link href={loginHref} className="btn-primary block w-full text-center">
          Continue to MFA sign-in
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {!secret ? (
        <div className="space-y-4">
          <p className="text-[13.5px] leading-6 text-ink-muted">
            Owners, administrators, approvers and payroll operators must confirm two-factor authentication before accessing employee or UKVI sponsor records.
          </p>
          <button type="button" onClick={startEnrolment} disabled={busy} className="btn-primary w-full">
            {busy ? "Generating setup key…" : "Generate authenticator setup key"}
          </button>
        </div>
      ) : (
        <form onSubmit={confirmEnrolment} className="space-y-4">
          <div className="rounded-lg border border-edge bg-surface-subtle p-4 space-y-2">
            <p className="text-[12px] font-medium text-ink-muted">Manual authenticator setup key (TOTP / SHA-1 / 30s)</p>
            <p className="break-all font-mono text-[13px] font-semibold text-ink-brand select-all">{secret}</p>
            {provisioningUri ? (
              <details className="text-[12px] text-ink-muted">
                <summary className="cursor-pointer hover:text-ink-brand">Show otpauth provisioning URI</summary>
                <p className="mt-2 break-all font-mono text-[11px]">{provisioningUri}</p>
              </details>
            ) : null}
          </div>

          <div>
            <label htmlFor="enrol-totp" className="label block mb-1.5">Enter 6-digit verification code</label>
            <input
              id="enrol-totp"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9\s]*"
              maxLength={7}
              required
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value)}
              className="w-full rounded-md border border-edge-strong px-3.5 py-2.5 font-mono text-[14px] tabular outline-none focus:border-ink-brand"
            />
          </div>

          <button type="submit" disabled={busy} className="btn-primary w-full">
            {busy ? "Verifying…" : "Verify & activate MFA"}
          </button>
        </form>
      )}

      {error ? (
        <p role="alert" className="rounded-sm bg-state-criticalBg px-3 py-2 text-[12.5px] text-state-critical">
          {error}
        </p>
      ) : null}
    </div>
  );
}
