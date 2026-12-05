"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { PasswordField } from "./PasswordField";

export function LoginForm({ mfaHint, planKey }: { mfaHint: boolean; planKey?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const [needsMfa, setNeedsMfa] = useState(mfaHint);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          ...(!useRecovery && totpCode ? { totpCode } : {}),
          ...(useRecovery && recoveryCode ? { recoveryCode } : {})
        })
      });
      const data = (await res.json().catch(() => ({}))) as {
        mfaRequired?: boolean;
        mfaEnrolmentRequired?: boolean;
        redirectTo?: string;
        detail?: string;
        title?: string;
      };

      if (res.status === 429) {
        setError(data.detail ?? "Too many attempts. Please wait a moment before trying again.");
        return;
      }
      if (!res.ok) {
        if (data.mfaRequired) {
          setNeedsMfa(true);
          setError(null);
          return;
        }
        const fallback = res.status >= 500
          ? `The server returned an error (HTTP ${res.status}). Please try again shortly.`
          : "Check your email and password and try again.";
        setError(data.detail ?? fallback);
        return;
      }

      if (data.mfaEnrolmentRequired) {
        router.push(`${data.redirectTo ?? "/mfa/enrol"}${planKey ? `?plan=${encodeURIComponent(planKey)}` : ""}`);
        router.refresh();
        return;
      }

      router.push(`/settings/billing${planKey ? `?plan=${encodeURIComponent(planKey)}` : ""}`);
      router.refresh();
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <div>
        <label htmlFor="email" className="label block mb-1.5">Email</label>
        <input
          id="email" type="email" autoComplete="username" required
          value={email} onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-md border border-edge-strong px-3.5 py-2.5 text-[14px] outline-none transition focus:border-ink-brand"
        />
      </div>

      <div>
        <label htmlFor="password" className="label block mb-1.5">Password</label>
        <PasswordField id="password" value={password} onChange={setPassword} autoComplete="current-password" />
      </div>

      {needsMfa ? (
        <div className="space-y-2">
          {!useRecovery ? (
            <div>
              <label htmlFor="totp" className="label block mb-1.5">Authenticator code</label>
              <input
                id="totp" inputMode="numeric" autoComplete="one-time-code"
                pattern="[0-9\s]*" maxLength={7} required
                value={totpCode} onChange={(e) => setTotpCode(e.target.value)}
                className="w-full border border-edge-strong rounded-sm px-3 py-2 text-[13px] font-mono tabular"
              />
            </div>
          ) : (
            <div>
              <label htmlFor="recoveryCode" className="label block mb-1.5">Recovery code</label>
              <input
                id="recoveryCode" autoComplete="off" placeholder="AAAAA-BBBBB" required
                value={recoveryCode} onChange={(e) => setRecoveryCode(e.target.value)}
                className="w-full border border-edge-strong rounded-sm px-3 py-2 text-[13px] font-mono uppercase"
              />
            </div>
          )}
          <div className="flex items-center justify-between text-[11.5px] text-ink-muted">
            <span>{useRecovery ? "Single-use recovery code." : "Six digits from your authenticator app."}</span>
            <button
              type="button"
              onClick={() => {
                setUseRecovery((prev) => !prev);
                setTotpCode("");
                setRecoveryCode("");
              }}
              className="font-medium text-ink-brand hover:underline"
            >
              {useRecovery ? "Use authenticator code" : "Use a recovery code"}
            </button>
          </div>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-[12.5px] text-state-critical bg-state-criticalBg rounded-sm px-3 py-2">
          {error}
        </p>
      ) : null}

      <div className="text-right">
        <Link href="/forgot-password" className="text-[12px] font-medium text-ink hover:underline">Forgot password?</Link>
      </div>
      <button className="btn-primary w-full" type="submit" disabled={busy}>
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
