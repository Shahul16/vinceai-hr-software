"use client";

import { useState } from "react";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email })
      });
      if (!response.ok) throw new Error("We could not process that request.");
      setSent(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (sent) return <p className="rounded-md bg-state-okBg px-3 py-2 text-[12.5px] text-state-ok">If an account exists for that email, a reset link is on its way.</p>;

  return (
    <form onSubmit={submit} className="grid gap-4">
      <label htmlFor="reset-email" className="label">Work email</label>
      <input id="reset-email" type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="w-full rounded-md border border-edge-strong px-3.5 py-2.5 text-[14px] outline-none transition focus:border-ink-brand" />
      {error ? <p role="alert" className="text-[12.5px] text-state-critical bg-state-criticalBg rounded-sm px-3 py-2">{error}</p> : null}
      <button className="btn-primary w-full" type="submit" disabled={busy}>{busy ? "Sending…" : "Send reset link"}</button>
    </form>
  );
}
