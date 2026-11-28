"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type Item = {
  id: string;
  name: string;
  category: string;
  severity: string;
  moduleMapping: string;
  maturity: string;
};

export default function ProblemsPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function load(search = q) {
    const res = await api<{ items: Item[]; total: number }>(
      `/api/v1/problems?pageSize=25&q=${encodeURIComponent(search)}`,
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
        Problem intelligence library
      </h1>
      <p className="mt-2 text-[color:var(--muted)]">
        {total || "…"} researched FS problems. Entries are design intelligence — not live customer findings.
        Scenarios separate facts, signals, hypotheses, recommendations, approvals, and verified outcomes.
      </p>
      <div className="mt-6 flex gap-2">
        <input
          className="flex-1 rounded-md border bg-transparent px-3 py-2 text-sm"
          style={{ borderColor: "var(--line)" }}
          value={q}
          placeholder="Search id or name"
          onChange={(e) => setQ(e.target.value)}
        />
        <button
          type="button"
          className="rounded-md border px-4 py-2 text-sm"
          style={{ borderColor: "var(--line)" }}
          onClick={() => load()}
        >
          Search
        </button>
      </div>
      {error && <p className="mt-4 text-sm text-red-300">{error}</p>}
      <div className="mt-6 space-y-3">
        {items.map((item) => (
          <Link
            key={item.id}
            href={`/app/problems/detail/?id=${item.id}`}
            className="block rounded-xl border p-4"
            style={{ borderColor: "var(--line)", background: "rgba(12,26,46,0.45)" }}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-semibold">{item.name}</p>
              <p className="text-xs text-[color:var(--muted)]">{item.id}</p>
            </div>
            <p className="mt-2 text-sm text-[color:var(--muted)]">
              {item.category} · {item.severity} · {item.moduleMapping} · maturity: {item.maturity}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
