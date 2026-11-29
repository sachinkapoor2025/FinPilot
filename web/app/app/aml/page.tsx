"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type CaseItem = {
  id: string;
  caseNumber: string;
  title: string;
  status: string;
  severity: string;
  customerRef: string | null;
  updatedAt: string;
};

export default function AmlCasesPage() {
  const [items, setItems] = useState<CaseItem[]>([]);
  const [total, setTotal] = useState(0);
  const [title, setTitle] = useState("");
  const [customerRef, setCustomerRef] = useState("");
  const [severity, setSeverity] = useState("high");
  const [summary, setSummary] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await api<{ items: CaseItem[]; total: number }>("/api/v1/aml/cases?pageSize=50");
    if (res.error) {
      setError(res.error.message);
      return;
    }
    setError(null);
    setItems(res.data?.items || []);
    setTotal(res.data?.total || 0);
  }

  useEffect(() => {
    load();
  }, []);

  async function createCase() {
    if (!title.trim()) return;
    setBusy(true);
    const res = await api<CaseItem>("/api/v1/aml/cases", {
      method: "POST",
      body: JSON.stringify({
        title: title.trim(),
        customerRef: customerRef.trim() || null,
        severity,
        summary: summary.trim() || null,
        signals: ["manual_intake"],
        alertSource: "manual",
      }),
    });
    setBusy(false);
    if (res.error) {
      setError(res.error.message);
      return;
    }
    setTitle("");
    setCustomerRef("");
    setSummary("");
    await load();
  }

  return (
    <div>
      <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
        AML / KYC investigation
      </h1>
      <p className="mt-2 text-[color:var(--muted)]">
        Governed workbench for alert investigation and narrative assist. AI never auto-files a SAR —
        dual-control approval is required, and FinPilot does not transmit filings to regulators.
      </p>

      <div
        className="mt-6 grid gap-3 rounded-xl border p-4"
        style={{ borderColor: "var(--line)", background: "rgba(12,26,46,0.45)" }}
      >
        <p className="text-xs uppercase tracking-[0.16em] text-[color:var(--muted)]">Open case</p>
        <input
          className="rounded-md border bg-transparent px-3 py-2 text-sm"
          style={{ borderColor: "var(--line)" }}
          placeholder="Case title (e.g. Rapid cash structuring — retail account)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <div className="flex flex-wrap gap-2">
          <input
            className="min-w-[12rem] flex-1 rounded-md border bg-transparent px-3 py-2 text-sm"
            style={{ borderColor: "var(--line)" }}
            placeholder="Customer ref"
            value={customerRef}
            onChange={(e) => setCustomerRef(e.target.value)}
          />
          <select
            className="rounded-md border bg-transparent px-3 py-2 text-sm"
            style={{ borderColor: "var(--line)" }}
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
          >
            <option value="critical">critical</option>
            <option value="high">high</option>
            <option value="medium">medium</option>
            <option value="low">low</option>
          </select>
        </div>
        <textarea
          className="min-h-[80px] rounded-md border bg-transparent px-3 py-2 text-sm"
          style={{ borderColor: "var(--line)" }}
          placeholder="Facts / alert summary"
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
        />
        <button
          type="button"
          disabled={busy}
          className="w-fit rounded-md px-4 py-2 text-sm font-medium"
          style={{ background: "var(--accent)", color: "#04212a" }}
          onClick={createCase}
        >
          Create case
        </button>
      </div>

      {error && <p className="mt-4 text-sm text-red-300">{error}</p>}
      <p className="mt-6 text-sm text-[color:var(--muted)]">{total} cases</p>
      <div className="mt-3 space-y-3">
        {items.map((item) => (
          <Link
            key={item.id}
            href={`/app/aml/detail/?id=${item.id}`}
            className="block rounded-xl border p-4"
            style={{ borderColor: "var(--line)", background: "rgba(12,26,46,0.45)" }}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-semibold">{item.title}</p>
              <p className="text-xs text-[color:var(--muted)]">{item.caseNumber}</p>
            </div>
            <p className="mt-2 text-sm text-[color:var(--muted)]">
              {item.status} · {item.severity}
              {item.customerRef ? ` · ${item.customerRef}` : ""}
            </p>
          </Link>
        ))}
        {!items.length && (
          <p className="text-sm text-[color:var(--muted)]">No AML cases yet. Create one above.</p>
        )}
      </div>
    </div>
  );
}
