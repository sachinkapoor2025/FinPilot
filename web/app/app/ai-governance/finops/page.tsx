"use client";

import { useEffect, useState } from "react";
import { AiGovSubnav } from "@/components/AiGovSubnav";
import { api } from "@/lib/api";

export default function FinopsPage() {
  const [summary, setSummary] = useState<Record<string, number> | null>(null);
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    const res = await api<{
      summary: Record<string, number>;
      items: Array<Record<string, unknown>>;
      notice?: string;
    }>("/api/v1/ai-governance/finops");
    if (res.error) return setError(res.error.message);
    setSummary(res.data?.summary || null);
    setItems(res.data?.items || []);
    setNotice(res.data?.notice || null);
  }

  useEffect(() => {
    load();
  }, []);

  const costUsd = ((summary?.cost ?? 0) / 1_000_000).toFixed(4);

  return (
    <div className="space-y-6">
      <AiGovSubnav />
      <div>
        <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
          AI FinOps
        </h1>
        <p className="mt-2 text-sm text-[color:var(--muted)]">
          Cost attribution from agent executions and tracked entries. Estimates are flagged
          separately from measured values.
        </p>
        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
        {notice && <p className="mt-3 text-sm text-teal-200">{notice}</p>}
      </div>

      <div className="grid gap-3 sm:grid-cols-3 text-sm">
        <div className="rounded-xl border px-4 py-3" style={{ borderColor: "var(--line)" }}>
          <div className="text-xs text-[color:var(--muted)]">Tokens tracked</div>
          <div className="text-2xl" style={{ fontFamily: "var(--font-display)" }}>
            {summary?.tokens ?? 0}
          </div>
        </div>
        <div className="rounded-xl border px-4 py-3" style={{ borderColor: "var(--line)" }}>
          <div className="text-xs text-[color:var(--muted)]">Cost (USD equiv.)</div>
          <div className="text-2xl" style={{ fontFamily: "var(--font-display)" }}>
            ${costUsd}
          </div>
        </div>
        <div className="rounded-xl border px-4 py-3" style={{ borderColor: "var(--line)" }}>
          <div className="text-xs text-[color:var(--muted)]">Estimate rows</div>
          <div className="text-2xl" style={{ fontFamily: "var(--font-display)" }}>
            {summary?.estimates ?? 0}
          </div>
        </div>
      </div>

      <ul className="space-y-2 text-sm text-[color:var(--muted)]">
        {items.slice(0, 50).map((i) => (
          <li key={String(i.id)}>
            {String(i.sourceType)} · {String(i.provider)} · {String(i.tokens)} tok ·{" "}
            {i.isEstimate ? "estimate" : "measured"}
          </li>
        ))}
        {items.length === 0 && (
          <li>No FinOps entries — agent executions write estimate rows when allowed.</li>
        )}
      </ul>
    </div>
  );
}
