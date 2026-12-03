"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function AddEmployeeForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [forename, setForename] = useState("");
  const [surname, setSurname] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [workLocation, setWorkLocation] = useState("London — Head Office");
  const [nation, setNation] = useState<"england-and-wales" | "scotland" | "northern-ireland">("england-and-wales");
  const [salaryPounds, setSalaryPounds] = useState("35000");
  const [sponsored, setSponsored] = useState(true);
  const [cosReference, setCosReference] = useState("");
  const [cosSocCode, setCosSocCode] = useState("3543");
  const [permissionExpiresOn, setPermissionExpiresOn] = useState("2028-06-30");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/employees", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          forename,
          surname,
          jobTitle,
          workLocation,
          nation,
          annualSalaryPounds: Number(salaryPounds),
          sponsored,
          ...(sponsored && cosReference ? { cosReference } : {}),
          ...(sponsored && cosSocCode ? { cosSocCode } : {}),
          ...(sponsored && permissionExpiresOn ? { permissionExpiresOn } : {})
        })
      });
      const data = (await res.json()) as { detail?: string };
      if (!res.ok) {
        setError(data.detail ?? "Could not add employee.");
        return;
      }
      setForename("");
      setSurname("");
      setJobTitle("");
      setCosReference("");
      setOpen(false);
      router.refresh();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button type="button" className="btn-primary" onClick={() => setOpen((v) => !v)}>
        {open ? "Close form" : "Add employee"}
      </button>

      {open ? (
        <form onSubmit={submit} className="card mt-4 p-5 space-y-4">
          <h2 className="font-semibold text-ink-brand">New employee record</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="text-[12px] font-medium">
              Forename
              <input
                required
                value={forename}
                onChange={(e) => setForename(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-edge-strong px-3 py-2 text-[13.5px] outline-none focus:border-ink-brand"
              />
            </label>
            <label className="text-[12px] font-medium">
              Surname
              <input
                required
                value={surname}
                onChange={(e) => setSurname(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-edge-strong px-3 py-2 text-[13.5px] outline-none focus:border-ink-brand"
              />
            </label>
            <label className="text-[12px] font-medium">
              Job title
              <input
                required
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-edge-strong px-3 py-2 text-[13.5px] outline-none focus:border-ink-brand"
              />
            </label>
            <label className="text-[12px] font-medium">
              Annual salary (£)
              <input
                type="number"
                min="1"
                required
                value={salaryPounds}
                onChange={(e) => setSalaryPounds(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-edge-strong px-3 py-2 text-[13.5px] font-mono outline-none focus:border-ink-brand"
              />
            </label>
            <label className="text-[12px] font-medium">
              Work location
              <input
                required
                value={workLocation}
                onChange={(e) => setWorkLocation(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-edge-strong px-3 py-2 text-[13.5px] outline-none focus:border-ink-brand"
              />
            </label>
            <label className="text-[12px] font-medium">
              UK nation calendar
              <select
                value={nation}
                onChange={(e) => setNation(e.target.value as "england-and-wales" | "scotland" | "northern-ireland")}
                className="mt-1.5 w-full rounded-md border border-edge-strong bg-surface px-3 py-2 text-[13.5px] outline-none focus:border-ink-brand"
              >
                <option value="england-and-wales">England &amp; Wales</option>
                <option value="scotland">Scotland</option>
                <option value="northern-ireland">Northern Ireland</option>
              </select>
            </label>
          </div>

          <label className="inline-flex items-center gap-2 text-[13px] font-medium">
            <input
              type="checkbox"
              checked={sponsored}
              onChange={(e) => setSponsored(e.target.checked)}
              className="h-4 w-4 rounded border-edge-strong"
            />
            Sponsored worker (attach Certificate of Sponsorship details)
          </label>

          {sponsored ? (
            <div className="grid gap-3 sm:grid-cols-3 rounded-md border border-edge bg-surface-sunk p-4">
              <label className="text-[12px] font-medium">
                CoS reference (optional)
                <input
                  placeholder="e.g. C2G4H91820M"
                  value={cosReference}
                  onChange={(e) => setCosReference(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-edge-strong bg-surface px-3 py-2 text-[13px] font-mono outline-none focus:border-ink-brand"
                />
              </label>
              <label className="text-[12px] font-medium">
                SOC code
                <input
                  value={cosSocCode}
                  onChange={(e) => setCosSocCode(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-edge-strong bg-surface px-3 py-2 text-[13px] font-mono outline-none focus:border-ink-brand"
                />
              </label>
              <label className="text-[12px] font-medium">
                Permission expires
                <input
                  type="date"
                  value={permissionExpiresOn}
                  onChange={(e) => setPermissionExpiresOn(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-edge-strong bg-surface px-3 py-2 text-[13px] font-mono outline-none focus:border-ink-brand"
                />
              </label>
            </div>
          ) : null}

          {error ? <p className="rounded-md bg-state-criticalBg px-3 py-2 text-[12.5px] text-state-critical">{error}</p> : null}

          <div className="flex gap-2">
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy ? "Saving…" : "Create employee"}
            </button>
            <button type="button" className="btn" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
