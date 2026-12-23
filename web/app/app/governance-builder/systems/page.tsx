"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AiSystemForm, type AiSystem } from "@/components/AiSystemForm";
import { api } from "@/lib/api";

const style = { borderColor: "var(--line)" };
const PAGE = 50;

export default function AiSystemsPage() {
  const [items, setItems] = useState<AiSystem[] | null>(null);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await api<{ items: AiSystem[]; total: number }>(
      `/api/v1/governance-builder/ai-systems?limit=${PAGE}&offset=${offset}`,
    );
    if (res.error) return setError(res.error.message);
    setError(null);
    setItems(res.data?.items ?? []);
    setTotal(res.data?.total ?? 0);
  }, [offset]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
            AI System Inventory
          </h1>
          <p className="mt-2 text-sm text-[color:var(--muted)]">
            Every AI system your organisation builds or uses. Details here are user-provided and
            not independently verified.
          </p>
        </div>
        <button type="button" className="rounded-md border px-3 py-2 text-sm" style={style} onClick={() => setAdding((v) => !v)}>
          {adding ? "Close" : "Add AI system"}
        </button>
      </div>
      {error && <p className="text-sm text-red-300">{error}</p>}
      {adding && (
        <AiSystemForm
          onSaved={() => {
            setAdding(false);
            load();
          }}
        />
      )}

      {items === null ? (
        !error && <p className="text-[color:var(--muted)]">Loading…</p>
      ) : total === 0 ? (
        <p className="rounded-xl border p-6 text-sm text-[color:var(--muted)]" style={style}>
          No AI systems recorded yet.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border" style={style}>
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-[color:var(--muted)]">
              <tr>
                {["System", "Lifecycle", "Impact", "Personal data", "Missing facts"].map((h) => (
                  <th key={h} className="px-3 py-2">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map((s) => (
                <tr key={s.id} className="border-t" style={style}>
                  <td className="px-3 py-2">
                    <Link className="underline" href={`/app/governance-builder/systems/detail/?id=${s.id}`}>
                      {s.name}
                    </Link>
                  </td>
                  <td className="px-3 py-2">{s.lifecycleStatus}</td>
                  <td className="px-3 py-2">{s.businessImpact}</td>
                  <td className="px-3 py-2">{s.personalDataUsage.replaceAll("_", " ")}</td>
                  <td className="px-3 py-2">{s.missingInformation.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {total > PAGE && (
        <div className="flex gap-3 text-sm">
          <button type="button" disabled={offset === 0} onClick={() => setOffset(offset - PAGE)}>Previous</button>
          <button type="button" disabled={offset + PAGE >= total} onClick={() => setOffset(offset + PAGE)}>Next</button>
        </div>
      )}
    </div>
  );
}
