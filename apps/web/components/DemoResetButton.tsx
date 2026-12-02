"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function DemoResetButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function handleReset() {
    setBusy(true);
    try {
      await fetch("/api/demo/reset", { method: "POST" });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleReset}
      disabled={busy}
      className="rounded-md border border-state-info/30 bg-white px-2.5 py-1 text-[11.5px] font-semibold text-state-info transition hover:bg-white/80 disabled:opacity-50"
    >
      {busy ? "Resetting…" : "Reset demo data"}
    </button>
  );
}
