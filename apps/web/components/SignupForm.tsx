"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { PasswordField } from "./PasswordField";

export function SignupForm({
  planKey,
  disabled = false
}: {
  planKey?: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", organisation: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function update(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form)
      });
      const data = (await response.json().catch(() => ({}))) as { detail?: string };
      if (!response.ok) {
        setError(data.detail ?? `The server returned an error (HTTP ${response.status}). Please try again shortly.`);
        return;
      }
      router.push(`/login?registered=1${planKey ? `&plan=${encodeURIComponent(planKey)}` : ""}`);
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="grid gap-4" onSubmit={submit}>
      <label className="text-[12px] font-medium">Your name<input required disabled={disabled} value={form.name} onChange={(event) => update("name", event.target.value)}       className="mt-1.5 w-full rounded-md border border-edge-strong px-3 py-2.5 text-sm outline-none focus:border-ink disabled:cursor-not-allowed disabled:bg-slate-100" autoComplete="name" /></label>
      <label className="text-[12px] font-medium">Organisation name<input required disabled={disabled} value={form.organisation} onChange={(event) => update("organisation", event.target.value)} className="mt-1.5 w-full rounded-md border border-edge-strong px-3 py-2.5 text-sm outline-none focus:border-ink disabled:cursor-not-allowed disabled:bg-slate-100" autoComplete="organization" /></label>
      <label className="text-[12px] font-medium">Work email<input required disabled={disabled} type="email" value={form.email} onChange={(event) => update("email", event.target.value)} className="mt-1.5 w-full rounded-md border border-edge-strong px-3 py-2.5 text-sm outline-none focus:border-ink disabled:cursor-not-allowed disabled:bg-slate-100" autoComplete="email" /></label>
      <label className="text-[12px] font-medium">Password<span className="mt-1.5 block"><PasswordField id="signup-password" value={form.password} onChange={(value) => update("password", value)} autoComplete="new-password" minLength={12} /></span><span className="mt-1 block text-[11px] font-normal text-slate-500">Use at least 12 characters.</span></label>
      {error ? <p className="rounded-md bg-state-criticalBg px-3 py-2 text-[12.5px] text-state-critical" role="alert">{error}</p> : null}
      <button className="btn-primary mt-1 w-full" disabled={busy || disabled} type="submit">{disabled ? "Registration paused" : busy ? "Creating workspace…" : "Create workspace"}</button>
      <p className="text-center text-[12px] leading-5 text-ink-muted">
        By creating a workspace, you agree to our{" "}
        <Link href="/terms" className="font-medium text-ink-brand underline">Terms of Service</Link>
        {" "}and{" "}
        <Link href="/privacy" className="font-medium text-ink-brand underline">Privacy Notice</Link>.
      </p>
    </form>
  );
}
