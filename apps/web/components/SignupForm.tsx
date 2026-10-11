"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function SignupForm() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", organisation: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function update(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form)
      });
      const data = (await response.json()) as { detail?: string };
      if (!response.ok) {
        setError(data.detail ?? "We could not create your account. Please check your details.");
        return;
      }
      router.push("/login?registered=1");
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="grid gap-4" onSubmit={submit}>
      <label className="text-[12px] font-medium">Your name<input required value={form.name} onChange={(event) => update("name", event.target.value)} className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-violet-600" autoComplete="name" /></label>
      <label className="text-[12px] font-medium">Organisation name<input required value={form.organisation} onChange={(event) => update("organisation", event.target.value)} className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-violet-600" autoComplete="organization" /></label>
      <label className="text-[12px] font-medium">Work email<input required type="email" value={form.email} onChange={(event) => update("email", event.target.value)} className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-violet-600" autoComplete="email" /></label>
      <label className="text-[12px] font-medium">Password<input required type="password" minLength={12} value={form.password} onChange={(event) => update("password", event.target.value)} className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-violet-600" autoComplete="new-password" /><span className="mt-1 block text-[11px] font-normal text-slate-500">Use at least 12 characters.</span></label>
      {error ? <p className="rounded-md bg-state-criticalBg px-3 py-2 text-[12.5px] text-state-critical" role="alert">{error}</p> : null}
      <button className="btn-primary mt-1 w-full" disabled={busy} type="submit">{busy ? "Creating workspace…" : "Create workspace"}</button>
    </form>
  );
}
