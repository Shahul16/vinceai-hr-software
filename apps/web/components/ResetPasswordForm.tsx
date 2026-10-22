"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PasswordField } from "./PasswordField";

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, password })
      });
      const data = (await response.json()) as { detail?: string };
      if (!response.ok) {
        setError(data.detail ?? "This reset link is invalid or expired.");
        return;
      }
      router.push("/login?reset=1");
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <label htmlFor="new-password" className="label">New password</label>
      <PasswordField id="new-password" value={password} onChange={setPassword} autoComplete="new-password" minLength={12} />
      <p className="text-[11.5px] text-ink-muted">Use at least 12 characters.</p>
      {error ? <p role="alert" className="text-[12.5px] text-state-critical bg-state-criticalBg rounded-sm px-3 py-2">{error}</p> : null}
      <button className="btn-primary w-full" type="submit" disabled={busy}>{busy ? "Updating…" : "Set new password"}</button>
    </form>
  );
}
