"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { DemoAnnouncementRecord } from "@/lib/demo-store";

export function AnnouncementsWorkspace({ items }: { items: DemoAnnouncementRecord[] }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/announcements", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title, body })
      });
      const data = (await res.json()) as { detail?: string };
      if (!res.ok) {
        setError(data.detail ?? "Could not publish announcement.");
        return;
      }
      setTitle("");
      setBody("");
      router.refresh();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
      <form onSubmit={submit} className="card p-5 space-y-4">
        <h2 className="font-semibold text-ink-brand">Publish announcement</h2>
        <label className="block text-[12px] font-medium">
          Title
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Updated eVisa share code reminder"
            className="mt-1.5 w-full rounded-md border border-edge-strong px-3 py-2 text-[13.5px] outline-none focus:border-ink-brand"
          />
        </label>
        <label className="block text-[12px] font-medium">
          Message
          <textarea
            required
            rows={4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Share policy updates or compliance reminders with staff."
            className="mt-1.5 w-full rounded-md border border-edge-strong px-3 py-2 text-[13.5px] outline-none focus:border-ink-brand"
          />
        </label>
        {error ? <p className="rounded-md bg-state-criticalBg px-3 py-2 text-[12.5px] text-state-critical">{error}</p> : null}
        <button className="btn-primary w-full" type="submit" disabled={busy}>
          {busy ? "Publishing…" : "Publish notice"}
        </button>
      </form>

      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="card p-10 text-center text-[13.5px] text-ink-muted">
            No announcements published yet.
          </div>
        ) : (
          items.map((item) => (
            <article key={item.id} className="card p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-semibold text-ink-brand">{item.title}</h3>
                <span className="font-mono text-[11.5px] text-ink-muted">{item.createdAtIso}</span>
              </div>
              <p className="mt-2 text-[13.5px] leading-6 text-ink-muted">{item.body}</p>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
