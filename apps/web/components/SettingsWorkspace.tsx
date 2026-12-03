"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export interface SettingsInitialData {
  legalName: string;
  companyNumber: string;
  nation: "england_and_wales" | "scotland" | "northern_ireland";
  licenceNumber: string;
  licenceExpiresOn: string;
  cosAllocation: number;
  cosUsed: number;
  authorisingOfficerName: string;
  authorisingOfficerEmail: string;
}

export function SettingsWorkspace({ initial }: { initial: SettingsInitialData }) {
  const router = useRouter();
  const [legalName, setLegalName] = useState(initial.legalName);
  const [companyNumber, setCompanyNumber] = useState(initial.companyNumber);
  const [nation, setNation] = useState<SettingsInitialData["nation"]>(initial.nation);
  const [licenceNumber, setLicenceNumber] = useState(initial.licenceNumber);
  const [licenceExpiresOn, setLicenceExpiresOn] = useState(initial.licenceExpiresOn);
  const [cosAllocation, setCosAllocation] = useState(String(initial.cosAllocation));
  const [authorisingOfficerName, setAuthorisingOfficerName] = useState(initial.authorisingOfficerName);
  const [authorisingOfficerEmail, setAuthorisingOfficerEmail] = useState(initial.authorisingOfficerEmail);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      const parsedAllocation = Number(cosAllocation);
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          legalName,
          ...(companyNumber.trim() ? { companyNumber: companyNumber.trim() } : {}),
          nation,
          ...(licenceNumber.trim() ? { licenceNumber: licenceNumber.trim() } : {}),
          ...(licenceExpiresOn ? { licenceExpiresOn } : {}),
          ...(Number.isFinite(parsedAllocation) ? { cosAllocation: parsedAllocation } : {}),
          ...(authorisingOfficerName.trim() ? { authorisingOfficerName: authorisingOfficerName.trim() } : {}),
          ...(authorisingOfficerEmail.trim() ? { authorisingOfficerEmail: authorisingOfficerEmail.trim() } : {})
        })
      });
      const data = (await res.json()) as { detail?: string };
      if (!res.ok) {
        setError(data.detail ?? "Could not save settings.");
        return;
      }
      setMessage("Organisation and sponsor licence settings saved.");
      router.refresh();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold text-ink-brand">Organisation, Nation &amp; Sponsor Licence</h2>
          <p className="mt-1 text-[12.5px] text-ink-muted">
            Your nation bank-holiday calendar controls all 10-day and 20-day UKVI reporting deadlines.
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-[12px] font-medium">
          Legal entity name
          <input
            required
            value={legalName}
            onChange={(e) => setLegalName(e.target.value)}
            className="mt-1.5 w-full rounded-md border border-edge-strong px-3 py-2 text-[13.5px] outline-none focus:border-ink-brand"
          />
        </label>
        <label className="text-[12px] font-medium">
          Companies House No.
          <input
            value={companyNumber}
            onChange={(e) => setCompanyNumber(e.target.value)}
            placeholder="e.g. 12345678"
            className="mt-1.5 w-full rounded-md border border-edge-strong px-3 py-2 text-[13.5px] font-mono outline-none focus:border-ink-brand"
          />
        </label>
        <label className="text-[12px] font-medium">
          Bank holiday calendar
          <select
            value={nation}
            onChange={(e) => setNation(e.target.value as SettingsInitialData["nation"])}
            className="mt-1.5 w-full rounded-md border border-edge-strong bg-surface px-3 py-2 text-[13.5px] outline-none focus:border-ink-brand"
          >
            <option value="england_and_wales">England &amp; Wales</option>
            <option value="scotland">Scotland</option>
            <option value="northern_ireland">Northern Ireland</option>
          </select>
        </label>
        <label className="text-[12px] font-medium">
          Sponsor Licence No.
          <input
            value={licenceNumber}
            onChange={(e) => setLicenceNumber(e.target.value)}
            placeholder="e.g. ABCD1234X"
            className="mt-1.5 w-full rounded-md border border-edge-strong px-3 py-2 text-[13.5px] font-mono outline-none focus:border-ink-brand"
          />
        </label>
        <label className="text-[12px] font-medium">
          Licence expiry date
          <input
            type="date"
            value={licenceExpiresOn}
            onChange={(e) => setLicenceExpiresOn(e.target.value)}
            className="mt-1.5 w-full rounded-md border border-edge-strong px-3 py-2 text-[13.5px] font-mono outline-none focus:border-ink-brand"
          />
        </label>
        <label className="text-[12px] font-medium">
          Annual CoS allocation
          <input
            type="number"
            min="0"
            max="5000"
            value={cosAllocation}
            onChange={(e) => setCosAllocation(e.target.value)}
            className="mt-1.5 w-full rounded-md border border-edge-strong px-3 py-2 text-[13.5px] font-mono outline-none focus:border-ink-brand"
          />
        </label>
        <label className="text-[12px] font-medium">
          Authorising Officer name
          <input
            value={authorisingOfficerName}
            onChange={(e) => setAuthorisingOfficerName(e.target.value)}
            placeholder="Full name registered in SMS"
            className="mt-1.5 w-full rounded-md border border-edge-strong px-3 py-2 text-[13.5px] outline-none focus:border-ink-brand"
          />
        </label>
        <label className="text-[12px] font-medium sm:col-span-2">
          Authorising Officer email
          <input
            type="email"
            value={authorisingOfficerEmail}
            onChange={(e) => setAuthorisingOfficerEmail(e.target.value)}
            placeholder="ao@yourcompany.co.uk"
            className="mt-1.5 w-full rounded-md border border-edge-strong px-3 py-2 text-[13.5px] outline-none focus:border-ink-brand"
          />
        </label>
      </div>

      {error ? <p className="rounded-md bg-state-criticalBg px-3 py-2 text-[12.5px] text-state-critical">{error}</p> : null}
      {message ? <p className="rounded-md bg-state-okBg px-3 py-2 text-[12.5px] text-state-ok">{message}</p> : null}

      <button type="submit" className="btn-primary" disabled={busy}>
        {busy ? "Saving…" : "Save settings"}
      </button>
    </form>
  );
}
