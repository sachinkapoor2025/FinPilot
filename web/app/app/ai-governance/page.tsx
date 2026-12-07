"use client";

import { useEffect, useState } from "react";
import { API_BASE, api, getSession, openExport } from "@/lib/api";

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
  register?: UseCaseRow[];
  policy?: Record<string, unknown>;
  controls: Record<string, boolean>;
  usage: { agentRuns: number; recent: Array<Record<string, unknown>> };
  notice?: string;
};

type UseCaseRow = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  riskTier: string;
  status: string;
  humanOversight: string;
  decisionBinding: boolean;
  killReason: string | null;
  killSwitchAt: string | null;
  ownerUserId: string | null;
  updatedAt: string;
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
  const [register, setRegister] = useState<UseCaseRow[]>([]);
  const [summary, setSummary] = useState({ total: 0, approved: 0, killed: 0, high: 0 });
  const [runs, setRuns] = useState<RunRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [killReason, setKillReason] = useState<Record<string, string>>({});
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    key: "",
    name: "",
    riskTier: "limited",
    description: "",
  });

  async function load() {
    const [inv, runRes, reg] = await Promise.all([
      api<Inventory>("/api/v1/ai-governance/inventory"),
      api<{ items: RunRow[] }>("/api/v1/ai-governance/runs?pageSize=30"),
      api<{
        items: UseCaseRow[];
        summary: { total: number; approved: number; killed: number; high: number };
      }>("/api/v1/ai-governance/use-cases"),
    ]);
    if (inv.error) {
      setError(inv.error.message);
      return;
    }
    if (reg.error) {
      setError(reg.error.message);
      return;
    }
    setError(null);
    setData(inv.data || null);
    setRegister(reg.data?.items || inv.data?.register || []);
    setSummary(reg.data?.summary || { total: 0, approved: 0, killed: 0, high: 0 });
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

  async function seedDefaults() {
    setNotice(null);
    const res = await api<{ created: string[]; notice?: string }>(
      "/api/v1/ai-governance/use-cases/seed-defaults",
      { method: "POST", body: "{}" },
    );
    if (res.error) {
      setError(res.error.message);
      return;
    }
    setNotice(res.data?.notice || `Seeded: ${(res.data?.created || []).join(", ") || "none"}`);
    await load();
  }

  async function createUseCase() {
    setCreating(true);
    setNotice(null);
    const res = await api<UseCaseRow>("/api/v1/ai-governance/use-cases", {
      method: "POST",
      body: JSON.stringify({
        key: form.key.trim(),
        name: form.name.trim(),
        riskTier: form.riskTier,
        description: form.description.trim() || null,
      }),
    });
    setCreating(false);
    if (res.error) {
      setError(res.error.message);
      return;
    }
    setForm({ key: "", name: "", riskTier: "limited", description: "" });
    setNotice(`Created use case ${res.data?.key}`);
    await load();
  }

  async function act(id: string, action: "request-approval" | "approve" | "kill" | "resume") {
    setNotice(null);
    const body =
      action === "kill"
        ? JSON.stringify({ reason: killReason[id]?.trim() || "Emergency kill switch" })
        : "{}";
    const res = await api(`/api/v1/ai-governance/use-cases/${id}/${action}`, {
      method: "POST",
      body,
    });
    if (res.error) {
      setError(res.error.message);
      return;
    }
    setNotice(
      action === "kill"
        ? "Kill switch engaged — runtime assists for this use case are blocked."
        : action === "resume"
          ? "Use case resumed to approved."
          : action === "approve"
            ? "Use case approved (SoD)."
            : "Approval requested — another user must decide.",
    );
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
          Operational AI use-case register with owners, EU-aligned risk tiers, kill switch, and
          runtime gates. Model inventory and agent-run evidence for exams.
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
          <button
            type="button"
            className="rounded-md border px-3 py-2 text-sm"
            style={{ borderColor: "var(--line)" }}
            onClick={seedDefaults}
          >
            Seed Finance pack use cases
          </button>
        </div>

        <h2 className="mt-8 text-lg font-semibold">Use-case register</h2>
        <p className="mt-1 text-sm text-[color:var(--muted)]">
          {summary.total} registered · {summary.approved} approved · {summary.killed} killed ·{" "}
          {summary.high} high-risk. High-tier drafts cannot run assist until dual-control approved.
        </p>

        <div
          className="mt-4 grid gap-3 rounded-xl border p-4 sm:grid-cols-2"
          style={{ borderColor: "var(--line)" }}
        >
          <label className="text-sm">
            Key
            <input
              className="mt-1 w-full rounded-md border bg-transparent px-2 py-1.5"
              style={{ borderColor: "var(--line)" }}
              placeholder="e.g. vendor_chatbot"
              value={form.key}
              onChange={(e) => setForm((f) => ({ ...f, key: e.target.value }))}
            />
          </label>
          <label className="text-sm">
            Name
            <input
              className="mt-1 w-full rounded-md border bg-transparent px-2 py-1.5"
              style={{ borderColor: "var(--line)" }}
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
          </label>
          <label className="text-sm">
            Risk tier
            <select
              className="mt-1 w-full rounded-md border bg-transparent px-2 py-1.5"
              style={{ borderColor: "var(--line)" }}
              value={form.riskTier}
              onChange={(e) => setForm((f) => ({ ...f, riskTier: e.target.value }))}
            >
              <option value="minimal">minimal</option>
              <option value="limited">limited</option>
              <option value="high">high</option>
            </select>
          </label>
          <label className="text-sm sm:col-span-2">
            Description
            <input
              className="mt-1 w-full rounded-md border bg-transparent px-2 py-1.5"
              style={{ borderColor: "var(--line)" }}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </label>
          <button
            type="button"
            disabled={creating || !form.key.trim() || !form.name.trim()}
            className="rounded-md border px-3 py-2 text-sm disabled:opacity-40"
            style={{ borderColor: "var(--line)" }}
            onClick={createUseCase}
          >
            Register use case
          </button>
        </div>

        <ul className="mt-4 space-y-3 text-sm">
          {register.map((u) => (
            <li
              key={u.id}
              className="rounded-xl border px-4 py-3"
              style={{ borderColor: "var(--line)" }}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="font-medium">
                  {u.name}{" "}
                  <span className="text-[color:var(--muted)] font-normal">({u.key})</span>
                </div>
                <div className="text-xs uppercase tracking-wide text-[color:var(--muted)]">
                  {u.riskTier} · {u.status}
                  {u.status === "killed" ? " · KILLED" : ""}
                </div>
              </div>
              {u.description && (
                <p className="mt-1 text-[color:var(--muted)]">{u.description}</p>
              )}
              {u.killReason && (
                <p className="mt-1 text-red-300">Kill reason: {u.killReason}</p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                {(u.status === "draft" || u.status === "pending_approval") && (
                  <>
                    <button
                      type="button"
                      className="rounded-md border px-2 py-1 text-xs"
                      style={{ borderColor: "var(--line)" }}
                      onClick={() => act(u.id, "request-approval")}
                    >
                      Request approval
                    </button>
                    <button
                      type="button"
                      className="rounded-md border px-2 py-1 text-xs"
                      style={{ borderColor: "var(--line)" }}
                      onClick={() => act(u.id, "approve")}
                    >
                      Approve (SoD)
                    </button>
                  </>
                )}
                {u.status !== "killed" && (
                  <>
                    <input
                      className="min-w-[12rem] flex-1 rounded-md border bg-transparent px-2 py-1 text-xs"
                      style={{ borderColor: "var(--line)" }}
                      placeholder="Kill reason"
                      value={killReason[u.id] || ""}
                      onChange={(e) =>
                        setKillReason((m) => ({ ...m, [u.id]: e.target.value }))
                      }
                    />
                    <button
                      type="button"
                      className="rounded-md border border-red-500/40 px-2 py-1 text-xs text-red-200"
                      onClick={() => act(u.id, "kill")}
                    >
                      Kill switch
                    </button>
                  </>
                )}
                {u.status === "killed" && (
                  <button
                    type="button"
                    className="rounded-md border px-2 py-1 text-xs"
                    style={{ borderColor: "var(--line)" }}
                    onClick={() => act(u.id, "resume")}
                  >
                    Resume
                  </button>
                )}
              </div>
            </li>
          ))}
          {register.length === 0 && (
            <li className="text-[color:var(--muted)]">
              No registered use cases yet. Seed Finance pack defaults or add one above.
            </li>
          )}
        </ul>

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

        <h2 className="mt-8 text-lg font-semibold">Catalog templates</h2>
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
