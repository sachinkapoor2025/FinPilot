"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type RunItem = {
  id: string;
  status: string;
  url: string;
  label: string | null;
  scores: Record<string, number> | null;
  createdAt: string;
  summary: { findingCount?: number } | null;
};

export default function ScansPage() {
  const [url, setUrl] = useState("https://");
  const [label, setLabel] = useState("");
  const [items, setItems] = useState<RunItem[]>([]);
  const [disclaimer, setDisclaimer] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await api<{ items: RunItem[]; disclaimer: string }>("/api/v1/scans");
    if (res.error) {
      setError(res.error.message);
      return;
    }
    setError(null);
    setItems(res.data?.items || []);
    setDisclaimer(res.data?.disclaimer || "");
  }

  useEffect(() => {
    load();
  }, []);

  async function runScan() {
    if (!url.trim() || url.trim() === "https://") return;
    setBusy(true);
    setError(null);
    const res = await api<{ run: { id: string } }>("/api/v1/scans/run", {
      method: "POST",
      body: JSON.stringify({
        url: url.trim(),
        label: label.trim() || null,
      }),
    });
    setBusy(false);
    if (res.error) {
      setError(res.error.message);
      return;
    }
    const id = res.data?.run?.id;
    await load();
    if (id) window.location.href = `/app/scans/detail/?id=${id}`;
  }

  return (
    <div>
      <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
        Attack surface scans
      </h1>
      <p className="mt-2 text-[color:var(--muted)]">
        Paste a website or application URL. FinPilot runs serverless HTTP scanners and fans
        findings into Risk, Cyber, Cloud, Data, Ops, AI Gov, Credit, Claims, and Admin.
      </p>
      {disclaimer && (
        <p className="mt-4 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">
          {disclaimer}
        </p>
      )}

      <div
        className="mt-6 grid gap-3 rounded-xl border p-4"
        style={{ borderColor: "var(--line)", background: "rgba(12,26,46,0.45)" }}
      >
        <p className="text-xs uppercase tracking-[0.16em] text-[color:var(--muted)]">
          Run all scans
        </p>
        <input
          className="rounded-md border bg-transparent px-3 py-2 text-sm"
          style={{ borderColor: "var(--line)" }}
          placeholder="https://app.example-bank.com"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <input
          className="rounded-md border bg-transparent px-3 py-2 text-sm"
          style={{ borderColor: "var(--line)" }}
          placeholder="Label (optional)"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
        <button
          type="button"
          disabled={busy}
          className="w-fit rounded-md px-4 py-2 text-sm font-medium"
          style={{ background: "var(--accent)", color: "#04212a" }}
          onClick={runScan}
        >
          {busy ? "Scanning…" : "Run all scans"}
        </button>
      </div>

      {error && <p className="mt-4 text-sm text-red-300">{error}</p>}

      <h2 className="mt-8 text-lg font-semibold">Recent runs</h2>
      <div className="mt-3 space-y-3">
        {items.map((item) => (
          <Link
            key={item.id}
            href={`/app/scans/detail/?id=${item.id}`}
            className="block rounded-xl border p-4"
            style={{ borderColor: "var(--line)", background: "rgba(12,26,46,0.45)" }}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-semibold">{item.label || item.url}</p>
              <p className="text-xs text-[color:var(--muted)]">{item.status}</p>
            </div>
            <p className="mt-2 text-sm text-[color:var(--muted)]">
              {item.url}
              {item.summary?.findingCount != null
                ? ` · ${item.summary.findingCount} findings`
                : ""}
              {item.scores?.overall != null ? ` · score ${item.scores.overall}` : ""}
            </p>
          </Link>
        ))}
        {!items.length && (
          <p className="text-sm text-[color:var(--muted)]">No scans yet.</p>
        )}
      </div>
    </div>
  );
}
