"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { FindingsModulePage } from "@/components/FindingsModulePage";

type CaseItem = {
  id: string;
  caseNumber: string;
  title: string;
  status: string;
  severity: string;
  customerRef: string | null;
  updatedAt: string;
};

export function PackWorkbench(props: {
  title: string;
  blurb: string;
  apiBase: string; // /api/v1/credit
  detailBase: string; // /app/credit/detail
  findingsModule: "credit" | "claims";
  findingsBlurb: string;
}) {
  const [items, setItems] = useState<CaseItem[]>([]);
  const [total, setTotal] = useState(0);
  const [title, setTitle] = useState("");
  const [customerRef, setCustomerRef] = useState("");
  const [severity, setSeverity] = useState("medium");
  const [summary, setSummary] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await api<{ items: CaseItem[]; total: number }>(
      `${props.apiBase}/cases?pageSize=50`,
    );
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
  }, [props.apiBase]);

  async function createCase() {
    if (!title.trim()) return;
    setBusy(true);
    const res = await api<CaseItem>(`${props.apiBase}/cases`, {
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
    <div className="space-y-10">
      <div>
        <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
          {props.title}
        </h1>
        <p className="mt-2 text-[color:var(--muted)]">{props.blurb}</p>
        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}

        <div
          className="mt-6 grid gap-3 rounded-xl border p-4"
          style={{ borderColor: "var(--line)", background: "rgba(12,26,46,0.45)" }}
        >
          <p className="text-xs uppercase tracking-[0.16em] text-[color:var(--muted)]">
            Open case ({total})
          </p>
          <input
            className="rounded-md border bg-transparent px-3 py-2 text-sm"
            style={{ borderColor: "var(--line)" }}
            placeholder="Case title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <input
              className="min-w-[12rem] flex-1 rounded-md border bg-transparent px-3 py-2 text-sm"
              style={{ borderColor: "var(--line)" }}
              placeholder="Customer / policy ref"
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
            className="min-h-[5rem] rounded-md border bg-transparent px-3 py-2 text-sm"
            style={{ borderColor: "var(--line)" }}
            placeholder="Summary"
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
            {busy ? "Creating…" : "Create case"}
          </button>
        </div>

        <ul className="mt-6 space-y-2">
          {items.map((item) => (
            <li key={item.id}>
              <Link
                href={`${props.detailBase}/?id=${item.id}`}
                className="block rounded-xl border px-4 py-3 text-sm"
                style={{ borderColor: "var(--line)" }}
              >
                <span className="font-medium">{item.caseNumber}</span> · {item.title}
                <span className="text-[color:var(--muted)]">
                  {" "}
                  · {item.status} · {item.severity}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <FindingsModulePage
        title={`${props.title} scan findings`}
        module={props.findingsModule}
        blurb={props.findingsBlurb}
      />
    </div>
  );
}
