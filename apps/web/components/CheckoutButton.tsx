"use client";

import { useState } from "react";

export function CheckoutButton({ planKey }: { planKey: string }) {
  const [promoCode, setPromoCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function startCheckout() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          planKey,
          ...(promoCode.trim() ? { promotionCode: promoCode.trim().toUpperCase() } : {})
        })
      });
      const data = (await response.json()) as { url?: string; detail?: string; error?: string };
      if (!response.ok || !data.url) {
        setError(data.detail ?? data.error ?? "Checkout could not be started.");
        return;
      }
      window.location.assign(data.url);
    } catch {
      setError("Could not reach the billing service. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <div>
        <label htmlFor="promo-code-input" className="block text-[12px] font-medium text-ink-soft">
          Promotion code (optional)
        </label>
        <input
          id="promo-code-input"
          type="text"
          value={promoCode}
          onChange={(e) => setPromoCode(e.target.value)}
          placeholder="Enter code (or apply at payment)"
          className="mt-1.5 w-full max-w-xs rounded-md border border-edge-strong px-3 py-2 text-sm uppercase outline-none focus:border-ink"
        />
      </div>
      <button className="btn-primary" type="button" onClick={startCheckout} disabled={busy}>
        {busy ? "Opening checkout…" : "Start subscription"}
      </button>
      {error ? <p className="mt-2 text-[12px] text-state-critical" role="alert">{error}</p> : null}
    </div>
  );
}
