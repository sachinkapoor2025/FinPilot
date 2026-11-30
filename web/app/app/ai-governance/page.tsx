"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { FindingsModulePage } from "@/components/FindingsModulePage";

type Inventory = {
  models: Array<{
    id: string;
    provider: string;
    purpose: string;
    decisionBinding?: boolean;
    enabled?: boolean;
  }>;
  controls: Record<string, boolean>;
  usage: { agentRuns: number; recent: Array<Record<string, unknown>> };
  notice?: string;
};

export default function AiGovPage() {
  const [data, setData] = useState<Inventory | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Inventory>("/api/v1/ai-governance/inventory").then((res) => {
      if (res.error) setError(res.error.message);
      else setData(res.data || null);
    });
  }, []);

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
          AI Governance
        </h1>
        <p className="mt-2 text-[color:var(--muted)]">
          Model inventory, control flags, and recent agent runs for exam evidence. Models never bind
          SAR, credit, or claims decisions.
        </p>
        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
        {data?.notice && (
          <p className="mt-3 text-sm text-[color:var(--muted)]">{data.notice}</p>
        )}

        <h2 className="mt-8 text-lg font-semibold">Controls</h2>
        <ul className="mt-2 grid gap-2 sm:grid-cols-2 text-sm">
          {data &&
            Object.entries(data.controls).map(([k, v]) => (
              <li
                key={k}
                className="rounded-xl border px-3 py-2"
                style={{ borderColor: "var(--line)" }}
              >
                {k}: <strong>{String(v)}</strong>
              </li>
            ))}
        </ul>

        <h2 className="mt-8 text-lg font-semibold">Model inventory</h2>
        <ul className="mt-2 space-y-2 text-sm">
          {(data?.models || []).map((m) => (
            <li
              key={`${m.provider}-${m.id}`}
              className="rounded-xl border px-4 py-3"
              style={{ borderColor: "var(--line)" }}
            >
              <div className="font-medium">
                {m.provider} / {m.id}
              </div>
              <div className="text-[color:var(--muted)]">{m.purpose}</div>
              <div className="text-[color:var(--muted)]">
                decisionBinding={String(m.decisionBinding ?? false)}
                {typeof m.enabled === "boolean" ? ` · enabled=${m.enabled}` : ""}
              </div>
            </li>
          ))}
        </ul>

        <h2 className="mt-8 text-lg font-semibold">
          Recent agent runs ({data?.usage.agentRuns ?? 0} total)
        </h2>
        <ul className="mt-2 space-y-1 text-sm text-[color:var(--muted)]">
          {(data?.usage.recent || []).slice(0, 15).map((r) => (
            <li key={String(r.id)}>
              {String(r.agentKey)} · {String(r.modelProvider)}/{String(r.modelId)} ·{" "}
              {String(r.status)}
            </li>
          ))}
        </ul>
      </div>

      <FindingsModulePage
        title="AI-era surface findings"
        module="ai_gov"
        blurb="Scanner signals on auth/AI surfaces. Inventory above is the governance source of truth."
      />
    </div>
  );
}
