"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export interface WorkerDocumentItem {
  id: string;
  category: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  r2Key: string;
  retainUntil: string;
  createdAt: string;
}

export function WorkerEditPanels({
  workerId,
  currentJobTitle,
  currentWorkLocation,
  currentStatus,
  currentSalaryPounds,
  initialDocuments = []
}: {
  workerId: string;
  currentJobTitle: string;
  currentWorkLocation: string;
  currentStatus: "pending" | "active" | "left";
  currentSalaryPounds: number;
  initialDocuments?: WorkerDocumentItem[];
}) {
  const router = useRouter();
  const todayIso = new Date().toISOString().slice(0, 10);

  // Salary form state
  const [salary, setSalary] = useState(String(currentSalaryPounds));
  const [effectiveDate, setEffectiveDate] = useState(todayIso);
  const [salaryBusy, setSalaryBusy] = useState(false);
  const [salaryMsg, setSalaryMsg] = useState<{ text: string; createdCount: number } | null>(null);
  const [salaryErr, setSalaryErr] = useState<string | null>(null);

  // Profile form state
  const [jobTitle, setJobTitle] = useState(currentJobTitle);
  const [workLocation, setWorkLocation] = useState(currentWorkLocation);
  const [status, setStatus] = useState<"pending" | "active" | "left">(currentStatus);
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  // Right to Work form state
  const [method, setMethod] = useState<"online_share_code" | "manual_document" | "idsp_digital">("online_share_code");
  const [performedOn, setPerformedOn] = useState(todayIso);
  const [outcome, setOutcome] = useState<"confirmed" | "not_confirmed">("confirmed");
  const [listType, setListType] = useState<"A" | "B" | "">("B");
  const [statusExpiresOn, setStatusExpiresOn] = useState("2028-03-31");
  const [shareCodeLast4, setShareCodeLast4] = useState("7492");
  const [rtwBusy, setRtwBusy] = useState(false);
  const [rtwMsg, setRtwMsg] = useState<string | null>(null);
  const [rtwErr, setRtwErr] = useState<string | null>(null);
  const [selectedEvidenceKeys, setSelectedEvidenceKeys] = useState<string[]>([]);

  // Private evidence upload state
  const [documents, setDocuments] = useState<WorkerDocumentItem[]>(initialDocuments);
  const [docCategory, setDocCategory] = useState<"right_to_work" | "immigration" | "sponsorship" | "hr">("right_to_work");
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docBusy, setDocBusy] = useState(false);
  const [docErr, setDocErr] = useState<string | null>(null);
  const [docMsg, setDocMsg] = useState<string | null>(null);

  async function saveSalary(e: React.FormEvent) {
    e.preventDefault();
    setSalaryBusy(true);
    setSalaryMsg(null);
    setSalaryErr(null);
    try {
      const amount = Number(salary);
      if (!Number.isFinite(amount) || amount <= 0) {
        setSalaryErr("Enter a positive annual salary in GBP.");
        return;
      }
      const res = await fetch(`/api/employees/${workerId}/salary`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ newAnnualSalaryPounds: amount, effectiveDate })
      });
      const data = (await res.json()) as {
        detail?: string;
        obligationsCreated?: Array<{ title: string }>;
      };
      if (!res.ok) {
        setSalaryErr(data.detail ?? "Could not update salary.");
        return;
      }
      const created = data.obligationsCreated?.length ?? 0;
      setSalaryMsg({
        text:
          created > 0
            ? `Salary updated. ${created} UKVI reporting ${created === 1 ? "duty" : "duties"} raised automatically.`
            : "Salary updated. Matches Certificate of Sponsorship — no reporting duty raised.",
        createdCount: created
      });
      router.refresh();
    } catch {
      setSalaryErr("Could not reach the server.");
    } finally {
      setSalaryBusy(false);
    }
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileBusy(true);
    setProfileMsg(null);
    setProfileErr(null);
    try {
      const res = await fetch(`/api/employees/${workerId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jobTitle, workLocation, status })
      });
      const data = (await res.json()) as {
        detail?: string;
        obligationsCreated?: Array<{ title: string }>;
      };
      if (!res.ok) {
        setProfileErr(data.detail ?? "Could not save profile changes.");
        return;
      }
      const created = data.obligationsCreated?.length ?? 0;
      setProfileMsg(
        created > 0
          ? `Profile updated. ${created} reporting ${created === 1 ? "duty" : "duties"} created.`
          : "Profile updated."
      );
      router.refresh();
    } catch {
      setProfileErr("Could not reach the server.");
    } finally {
      setProfileBusy(false);
    }
  }

  async function saveRtw(e: React.FormEvent) {
    e.preventDefault();
    setRtwBusy(true);
    setRtwMsg(null);
    setRtwErr(null);
    try {
      const res = await fetch(`/api/employees/${workerId}/right-to-work`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          method,
          performedOn,
          outcome,
          listType: listType === "" ? null : listType,
          statusExpiresOn: listType === "A" || !statusExpiresOn ? null : statusExpiresOn,
          shareCodeLast4: method === "online_share_code" && shareCodeLast4.length === 4 ? shareCodeLast4 : null,
          evidenceKeys: selectedEvidenceKeys
        })
      });
      const data = (await res.json().catch(() => ({}))) as {
        detail?: string;
        excuse?: string;
        followUpDueOn?: string | null;
        warnings?: string[];
      };
      if (!res.ok) {
        setRtwErr(data.detail ?? "Could not record Right-to-Work check.");
        return;
      }
      const warn = data.warnings?.length ? ` Note: ${data.warnings.join(" ")}` : "";
      setRtwMsg(`Check recorded (excuse: ${data.excuse ?? "none"}).${warn}`);
      router.refresh();
    } catch {
      setRtwErr("Could not reach the server.");
    } finally {
      setRtwBusy(false);
    }
  }

  async function uploadDocument(e: React.FormEvent) {
    e.preventDefault();
    if (!docFile) {
      setDocErr("Select a PDF, JPEG, PNG, or WebP evidence file.");
      return;
    }
    setDocBusy(true);
    setDocErr(null);
    setDocMsg(null);
    try {
      const form = new FormData();
      form.set("employeeId", workerId);
      form.set("category", docCategory);
      form.set("file", docFile);
      const res = await fetch("/api/documents", { method: "POST", body: form });
      const data = (await res.json().catch(() => ({}))) as {
        document?: WorkerDocumentItem;
        detail?: string;
      };
      if (!res.ok || !data.document) {
        setDocErr(data.detail ?? `Upload failed (HTTP ${res.status}).`);
        return;
      }
      setDocuments((prev) => [data.document!, ...prev]);
      setSelectedEvidenceKeys((prev) => [...new Set([...prev, data.document!.r2Key])]);
      setDocFile(null);
      setDocMsg(`Uploaded ${data.document.fileName} (SHA-256 ${data.document.sha256.slice(0, 12)}…).`);
      router.refresh();
    } catch {
      setDocErr("Could not reach the server.");
    } finally {
      setDocBusy(false);
    }
  }

  return (
    <div className="mt-6 grid gap-4 md:grid-cols-2">
      {/* Update Salary */}
      <form onSubmit={saveSalary} className="card p-5 space-y-4">
        <div>
          <h2 className="font-semibold text-ink-brand">Amend annual salary</h2>
          <p className="mt-1 text-[12.5px] text-ink-muted">
            Changing a sponsored worker&apos;s salary away from their CoS automatically raises a UKVI reporting duty.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-[12px] font-medium">
            Annual salary (£)
            <input
              type="number"
              min="1"
              step="1"
              required
              value={salary}
              onChange={(e) => setSalary(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-edge-strong px-3 py-2 text-[13.5px] font-mono outline-none focus:border-ink-brand"
            />
          </label>
          <label className="text-[12px] font-medium">
            Effective date
            <input
              type="date"
              required
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-edge-strong px-3 py-2 text-[13.5px] font-mono outline-none focus:border-ink-brand"
            />
          </label>
        </div>

        {salaryErr ? <p className="rounded-md bg-state-criticalBg px-3 py-2 text-[12.5px] text-state-critical">{salaryErr}</p> : null}
        {salaryMsg ? (
          <div className="rounded-md bg-state-okBg px-3 py-2 text-[12.5px] text-state-ok">
            <p>{salaryMsg.text}</p>
            {salaryMsg.createdCount > 0 ? (
              <Link href="/duties" className="mt-1 inline-block font-semibold underline">
                Open Reporting duties →
              </Link>
            ) : null}
          </div>
        ) : null}

        <button className="btn-primary" type="submit" disabled={salaryBusy}>
          {salaryBusy ? "Saving…" : "Update salary"}
        </button>
      </form>

      {/* Edit Employment Details */}
      <form onSubmit={saveProfile} className="card p-5 space-y-4">
        <div>
          <h2 className="font-semibold text-ink-brand">Edit role &amp; status</h2>
          <p className="mt-1 text-[12.5px] text-ink-muted">
            Updates to job title, work location, or leaving status are checked against sponsorship rules.
          </p>
        </div>

        <div className="space-y-3">
          <label className="block text-[12px] font-medium">
            Job title
            <input
              type="text"
              required
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-edge-strong px-3 py-2 text-[13.5px] outline-none focus:border-ink-brand"
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-[12px] font-medium">
              Work location
              <input
                type="text"
                required
                value={workLocation}
                onChange={(e) => setWorkLocation(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-edge-strong px-3 py-2 text-[13.5px] outline-none focus:border-ink-brand"
              />
            </label>
            <label className="block text-[12px] font-medium">
              Employment status
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as "pending" | "active" | "left")}
                className="mt-1.5 w-full rounded-md border border-edge-strong bg-surface px-3 py-2 text-[13.5px] outline-none focus:border-ink-brand"
              >
                <option value="active">Active</option>
                <option value="pending">Pending</option>
                <option value="left">Left</option>
              </select>
            </label>
          </div>
        </div>

        {profileErr ? <p className="rounded-md bg-state-criticalBg px-3 py-2 text-[12.5px] text-state-critical">{profileErr}</p> : null}
        {profileMsg ? <p className="rounded-md bg-state-okBg px-3 py-2 text-[12.5px] text-state-ok">{profileMsg}</p> : null}

        <button className="btn" type="submit" disabled={profileBusy}>
          {profileBusy ? "Saving…" : "Save role changes"}
        </button>
      </form>

      {/* Record Right to Work Check */}
      <form onSubmit={saveRtw} className="card p-5 space-y-4 md:col-span-2">
        <div>
          <h2 className="font-semibold text-ink-brand">Record Right-to-Work check</h2>
          <p className="mt-1 text-[12.5px] text-ink-muted">
            Checks are append-only: recording a new check supersedes the previous record while keeping audit history.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="text-[12px] font-medium">
            Check method
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as "online_share_code" | "manual_document" | "idsp_digital")}
              className="mt-1.5 w-full rounded-md border border-edge-strong bg-surface px-3 py-2 text-[13px] outline-none focus:border-ink-brand"
            >
              <option value="online_share_code">Online share code</option>
              <option value="idsp_digital">IDSP digital check</option>
              <option value="manual_document">Manual document</option>
            </select>
          </label>
          <label className="text-[12px] font-medium">
            Performed on
            <input
              type="date"
              required
              value={performedOn}
              onChange={(e) => setPerformedOn(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-edge-strong px-3 py-2 text-[13px] font-mono outline-none focus:border-ink-brand"
            />
          </label>
          <label className="text-[12px] font-medium">
            Outcome
            <select
              value={outcome}
              onChange={(e) => setOutcome(e.target.value as "confirmed" | "not_confirmed")}
              className="mt-1.5 w-full rounded-md border border-edge-strong bg-surface px-3 py-2 text-[13px] outline-none focus:border-ink-brand"
            >
              <option value="confirmed">Confirmed</option>
              <option value="not_confirmed">Not confirmed</option>
            </select>
          </label>
          <label className="text-[12px] font-medium">
            Excuse list
            <select
              value={listType}
              onChange={(e) => setListType(e.target.value as "A" | "B" | "")}
              className="mt-1.5 w-full rounded-md border border-edge-strong bg-surface px-3 py-2 text-[13px] outline-none focus:border-ink-brand"
            >
              <option value="B">List B (Time-limited)</option>
              <option value="A">List A (Indefinite)</option>
              <option value="">None</option>
            </select>
          </label>
          <label className="text-[12px] font-medium">
            {listType === "A" ? "Share code last 4" : "Permission expires"}
            {listType === "A" ? (
              <input
                type="text"
                maxLength={4}
                value={shareCodeLast4}
                onChange={(e) => setShareCodeLast4(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-edge-strong px-3 py-2 text-[13px] font-mono outline-none focus:border-ink-brand"
              />
            ) : (
              <input
                type="date"
                value={statusExpiresOn}
                onChange={(e) => setStatusExpiresOn(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-edge-strong px-3 py-2 text-[13px] font-mono outline-none focus:border-ink-brand"
              />
            )}
          </label>
        </div>

        {rtwErr ? <p className="rounded-md bg-state-criticalBg px-3 py-2 text-[12.5px] text-state-critical">{rtwErr}</p> : null}
        {rtwMsg ? <p className="rounded-md bg-state-okBg px-3 py-2 text-[12.5px] text-state-ok">{rtwMsg}</p> : null}

        {documents.length > 0 ? (
          <div className="space-y-1.5 rounded-md border border-edge bg-surface-subtle p-3">
            <p className="text-[12px] font-medium text-ink-brand">Attach uploaded evidence documents</p>
            <div className="flex flex-wrap gap-3">
              {documents.map((doc) => {
                const checked = selectedEvidenceKeys.includes(doc.r2Key);
                return (
                  <label key={doc.id} className="inline-flex items-center gap-1.5 text-[12px] text-ink-soft">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        setSelectedEvidenceKeys((prev) =>
                          e.target.checked ? [...prev, doc.r2Key] : prev.filter((k) => k !== doc.r2Key)
                        );
                      }}
                    />
                    <span>{doc.fileName}</span>
                  </label>
                );
              })}
            </div>
          </div>
        ) : null}

        <button className="btn-primary" type="submit" disabled={rtwBusy}>
          {rtwBusy ? "Recording…" : "Record check"}
        </button>
      </form>

      {/* Private Evidence Vault (Cloudflare R2) */}
      <form onSubmit={uploadDocument} className="card p-5 space-y-4 md:col-span-2">
        <div>
          <h2 className="font-semibold text-ink-brand">Private Evidence Vault</h2>
          <p className="mt-1 text-[12.5px] text-ink-muted">
            PDF, JPEG, PNG or WebP files (max 10 MiB) stored privately with SHA-256 hashes and short-lived signed downloads.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-[12px] font-medium">
            Document category
            <select
              value={docCategory}
              onChange={(e) => setDocCategory(e.target.value as "right_to_work" | "immigration" | "sponsorship" | "hr")}
              className="mt-1.5 w-full rounded-md border border-edge-strong bg-surface px-3 py-2 text-[13px] outline-none focus:border-ink-brand"
            >
              <option value="right_to_work">Right to work</option>
              <option value="immigration">Immigration &amp; eVisa</option>
              <option value="sponsorship">Sponsorship / CoS</option>
              <option value="hr">HR / Contract</option>
            </select>
          </label>
          <label className="text-[12px] font-medium sm:col-span-2">
            Evidence file
            <input
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
              className="mt-1.5 block w-full text-[13px]"
            />
          </label>
        </div>

        {docErr ? <p className="rounded-md bg-state-criticalBg px-3 py-2 text-[12.5px] text-state-critical">{docErr}</p> : null}
        {docMsg ? <p className="rounded-md bg-state-okBg px-3 py-2 text-[12.5px] text-state-ok">{docMsg}</p> : null}

        <button className="btn" type="submit" disabled={docBusy}>
          {docBusy ? "Uploading…" : "Upload private document"}
        </button>

        {documents.length > 0 ? (
          <div className="mt-3 divide-y divide-edge rounded-md border border-edge">
            {documents.map((doc) => (
              <div key={doc.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5 text-[12.5px]">
                <div>
                  <span className="font-medium text-ink-brand">{doc.fileName}</span>
                  <span className="ml-2 font-mono text-[11px] text-ink-muted">
                    {doc.category} · {(doc.sizeBytes / 1024).toFixed(1)} KB · retain until {doc.retainUntil}
                  </span>
                </div>
                <a className="btn py-1 text-[12px]" href={`/api/documents/${doc.id}/download`} target="_blank" rel="noreferrer">
                  Signed download
                </a>
              </div>
            ))}
          </div>
        ) : null}
      </form>
    </div>
  );
}
