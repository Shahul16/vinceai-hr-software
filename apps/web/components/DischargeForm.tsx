"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Recording that a duty was reported.
 *
 * The SMS reference is required, not optional. It is the evidence the
 * customer shows a compliance officer — a duty marked done with nothing
 * behind it is worse than one left open, because it hides the gap.
 */
export function DischargeForm({ obligationId }: { obligationId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/obligations/${obligationId}/discharge`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ smsReference: reference.trim() })
      });
      const data = (await res.json()) as { detail?: string; title?: string; note?: string };
      if (!res.ok) {
        setError(data.detail ?? data.title ?? "Could not record this. Please try again.");
        return;
      }
      setNote(data.note ?? null);
      router.refresh();
    } catch {
      setError("Could not reach the server. Your entry has not been saved — please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (note) {
    return <p className="text-[11.5px] text-state-ok mt-2 max-w-[220px]">{note}</p>;
  }

  if (!open) {
    return (
      <button className="btn mt-2" type="button" onClick={() => setOpen(true)}>
        Mark reported
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="mt-2 text-left">
      <label htmlFor={`ref-${obligationId}`} className="label block mb-1">
        SMS reference
      </label>
      <input
        id={`ref-${obligationId}`}
        value={reference}
        onChange={(e) => setReference(e.target.value)}
        placeholder="SMS-0000000"
        required
        className="border border-edge-strong rounded-sm px-2 py-1 text-[12.5px] font-mono w-[180px]"
      />
      <p className="text-[10.5px] text-ink-muted mt-1 max-w-[200px]">
        The reference from your SMS submission. Kept as audit evidence.
      </p>
      {error ? <p className="text-[11.5px] text-state-critical mt-1 max-w-[200px]">{error}</p> : null}
      <div className="flex gap-2 mt-2">
        <button className="btn-primary" type="submit" disabled={busy || reference.trim().length === 0}>
          {busy ? "Saving…" : "Save"}
        </button>
        <button className="btn" type="button" onClick={() => setOpen(false)} disabled={busy}>
          Cancel
        </button>
      </div>
    </form>
  );
}
