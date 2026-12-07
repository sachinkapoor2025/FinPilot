"use client";

import { useEffect, useState } from "react";
import { API_BASE, api, getSession, openExport } from "@/lib/api";
import { FindingsModulePage } from "@/components/FindingsModulePage";

type Inventory = {
  models: Array<{
    id: string;
    provider: string;
    purpose: string;
    decisionBinding?: boolean;
    enabled?: boolean;
    useCases?: string[];
  }>;
  useCases?: Array<{ id: string; name: string; binding: boolean; dualControl: boolean }>;
  policy?: Record<string, unknown>;
  controls: Record<string, boolean>;
  usage: { agentRuns: number; recent: Array<Record<string, unknown>> };
  notice?: string;
};

type RunRow = {
  id: string;
  agentKey: string;
  modelProvider: string | null;
  modelId: string | null;
  status: string;
  promptHash?: string;
  createdAt: string;
};

export default function AiGovPage() {
  const [data, setData] = useState<Inventory | null>(null);
  const [runs, setRuns] = useState<RunRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    const [inv, runRes] = await Promise.all([
      api<Inventory>("/api/v1/ai-governance/inventory"),
      api<{ items: RunRow[] }>("/api/v1/ai-governance/runs?pageSize=30"),
    ]);
    if (inv.error) {
      setError(inv.error.message);
      return;
    }
    setError(null);
    setData(inv.data || null);
    setRuns(runRes.data?.items || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function togglePolicy(key: string, value: boolean) {
    setNotice(null);
    const res = await api<{ policy: Record<string, unknown> }>("/api/v1/ai-governance/policy", {
      method: "PATCH",
      body: JSON.stringify({ [key]: value }),
    });
    if (res.error) {
      setError(res.error.message);
      return;
    }
    setNotice("AI policy updated (core non-binding rails cannot be disabled).");
    await load();
  }

  async function downloadEvidence(format: "json" | "html") {
    try {
      if (format === "html") {
        await openExport("/api/v1/ai-governance/export?format=html");
        return;
      }
      const session = getSession();
      const res = await fetch(`${API_BASE}/api/v1/ai-governance/export?format=json`, {
        headers: session?.token ? { authorization: `Bearer ${session.token}` } : {},
      });
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "finpilot-ai-governance-evidence.json";
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Export failed");
    }
  }

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
          AI Governance
        </h1>
        <p className="mt-2 text-[color:var(--muted)]">
          Stand-alone suite: model inventory, use-case register, policy rails, agent-run ledger, and
          exam evidence export. Works with or without Finance Workbench.
        </p>
        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
        {notice && <p className="mt-3 text-sm text-teal-200">{notice}</p>}
        {data?.notice && (
          <p className="mt-3 text-sm text-[color:var(--muted)]">{data.notice}</p>
        )}

        <div className="mt-6 flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-md border px-3 py-2 text-sm"
            style={{ borderColor: "var(--line)" }}
            onClick={() => downloadEvidence("json")}
          >
            Export evidence JSON
          </button>
          <button
            type="button"
            className="rounded-md border px-3 py-2 text-sm"
            style={{ borderColor: "var(--line)" }}
            onClick={() => downloadEvidence("html")}
          >
            Export evidence PDF/print
          </button>
        </div>

        <h2 className="mt-8 text-lg font-semibold">Policy rails</h2>
        <ul className="mt-2 grid gap-2 sm:grid-cols-2 text-sm">
          {(
            [
              ["dualControlRequiredForHighRisk", "Dual-control for high-risk AI actions"],
              ["requirePromptHash", "Require prompt hash on assists"],
              ["noAutoCreditDecision", "No auto credit decision"],
              ["noAutoClaimsSettlement", "No auto claims settlement"],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="flex items-center gap-2 rounded-xl border px-3 py-2"
              style={{ borderColor: "var(--line)" }}
            >
              <input
                type="checkbox"
                checked={Boolean(data?.policy?.[key] ?? data?.controls?.[key])}
                onChange={(e) => togglePolicy(key, e.target.checked)}
              />
              {label}
            </label>
          ))}
        </ul>
        <p className="mt-2 text-xs text-[color:var(--muted)]">
          suggestionOnly + noAutoSar + humanAccountability are hard rails and cannot be turned off.
        </p>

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

        <h2 className="mt-8 text-lg font-semibold">AI use cases</h2>
        <ul className="mt-2 space-y-2 text-sm">
          {(data?.useCases || []).map((u) => (
            <li
              key={u.id}
              className="rounded-xl border px-4 py-3"
              style={{ borderColor: "var(--line)" }}
            >
              <div className="font-medium">{u.name}</div>
              <div className="text-[color:var(--muted)]">
                binding={String(u.binding)} · dualControl={String(u.dualControl)}
              </div>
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
            </li>
          ))}
        </ul>

        <h2 className="mt-8 text-lg font-semibold">
          Agent run ledger ({data?.usage.agentRuns ?? 0} total)
        </h2>
        <ul className="mt-2 space-y-1 text-sm text-[color:var(--muted)]">
          {runs.map((r) => (
            <li key={r.id}>
              {r.agentKey} · {r.modelProvider}/{r.modelId} · {r.status}
              {r.promptHash ? ` · hash ${r.promptHash}` : ""}
            </li>
          ))}
          {runs.length === 0 && <li>No agent runs yet.</li>}
        </ul>
      </div>

    </div>
  );
}
