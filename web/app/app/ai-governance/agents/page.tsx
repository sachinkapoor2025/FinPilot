"use client";

import { useEffect, useState } from "react";
import { AiGovSubnav } from "@/components/AiGovSubnav";
import { api } from "@/lib/api";

type Agent = {
  id: string;
  key: string;
  name: string;
  status: string;
  riskTier: string;
  autonomyLevel: string;
  tokensUsedMonth: number;
  monthlyBudgetTokens: number;
  killSwitchAt?: string | null;
};

export default function AgentsPage() {
  const [items, setItems] = useState<Agent[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [form, setForm] = useState({ key: "", name: "", riskTier: "limited" });
  const [toolKey, setToolKey] = useState("read_docs");
  const [execTool, setExecTool] = useState("read_docs");
  const [approvalTicket, setApprovalTicket] = useState("");

  async function load() {
    const res = await api<{ items: Agent[] }>("/api/v1/ai-governance/agents");
    if (res.error) return setError(res.error.message);
    setError(null);
    setItems(res.data?.items || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function createAgent() {
    const res = await api("/api/v1/ai-governance/agents", {
      method: "POST",
      body: JSON.stringify(form),
    });
    if (res.error) return setError(res.error.message);
    setNotice("Agent registered");
    setForm({ key: "", name: "", riskTier: "limited" });
    await load();
  }

  async function addTool(id: string, allowed: boolean) {
    const res = await api(`/api/v1/ai-governance/agents/${id}/tools`, {
      method: "POST",
      body: JSON.stringify({
        toolKey,
        name: toolKey,
        allowed,
        requiresApproval: !allowed || toolKey.includes("spend") || toolKey.includes("write"),
      }),
    });
    if (res.error) return setError(res.error.message);
    setNotice(`Tool ${toolKey} added (allowed=${allowed})`);
  }

  async function execute(id: string, withApproval: boolean) {
    const res = await api<{ notice?: string }>(`/api/v1/ai-governance/agents/${id}/execute`, {
      method: "POST",
      body: JSON.stringify({
        toolKey: execTool,
        toolArgs: { query: "demo", api_token: "should-redact" },
        humanApproved: withApproval,
        approvalTicket: withApproval ? approvalTicket || "other-approver-id" : null,
      }),
    });
    if (res.error) return setError(res.error.message);
    setNotice(res.data?.notice || "Execution recorded");
    await load();
  }

  async function kill(id: string) {
    const res = await api(`/api/v1/ai-governance/agents/${id}/kill`, {
      method: "POST",
      body: JSON.stringify({ reason: "Operator kill switch" }),
    });
    if (res.error) return setError(res.error.message);
    setNotice("Kill switch engaged");
    await load();
  }

  return (
    <div className="space-y-6">
      <AiGovSubnav />
      <div>
        <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
          Agent Governance
        </h1>
        <p className="mt-2 text-sm text-[color:var(--muted)]">
          Inventory, tool permissions, deny-by-default execution, human approval (no self-approval),
          budgets, and kill switch. Enforcement is server-side — not a label dashboard.
        </p>
        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
        {notice && <p className="mt-3 text-sm text-teal-200">{notice}</p>}
      </div>

      <div className="grid gap-3 rounded-xl border p-4 sm:grid-cols-3" style={{ borderColor: "var(--line)" }}>
        <input
          className="rounded-md border bg-transparent px-2 py-1.5 text-sm"
          style={{ borderColor: "var(--line)" }}
          placeholder="key"
          value={form.key}
          onChange={(e) => setForm((f) => ({ ...f, key: e.target.value }))}
        />
        <input
          className="rounded-md border bg-transparent px-2 py-1.5 text-sm"
          style={{ borderColor: "var(--line)" }}
          placeholder="name"
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
        />
        <button type="button" className="rounded-md border px-3 py-2 text-sm" style={{ borderColor: "var(--line)" }} onClick={createAgent}>
          Register agent
        </button>
      </div>

      <div className="flex flex-wrap gap-2 text-sm">
        <input
          className="rounded-md border bg-transparent px-2 py-1"
          style={{ borderColor: "var(--line)" }}
          value={toolKey}
          onChange={(e) => setToolKey(e.target.value)}
          placeholder="tool_key"
        />
        <input
          className="rounded-md border bg-transparent px-2 py-1"
          style={{ borderColor: "var(--line)" }}
          value={execTool}
          onChange={(e) => setExecTool(e.target.value)}
          placeholder="execute tool"
        />
        <input
          className="min-w-[12rem] rounded-md border bg-transparent px-2 py-1"
          style={{ borderColor: "var(--line)" }}
          value={approvalTicket}
          onChange={(e) => setApprovalTicket(e.target.value)}
          placeholder="approver user id (not self)"
        />
      </div>

      <ul className="space-y-3 text-sm">
        {items.map((a) => (
          <li key={a.id} className="rounded-xl border px-4 py-3" style={{ borderColor: "var(--line)" }}>
            <div className="font-medium">
              {a.name} <span className="text-[color:var(--muted)]">({a.key})</span>
            </div>
            <div className="text-xs text-[color:var(--muted)]">
              {a.status} · {a.riskTier} · {a.autonomyLevel} · tokens {a.tokensUsedMonth}/
              {a.monthlyBudgetTokens}
              {a.killSwitchAt ? " · KILLED" : ""}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className="rounded-md border px-2 py-1 text-xs" style={{ borderColor: "var(--line)" }} onClick={() => addTool(a.id, true)}>
                Allow tool
              </button>
              <button type="button" className="rounded-md border px-2 py-1 text-xs" style={{ borderColor: "var(--line)" }} onClick={() => execute(a.id, false)}>
                Execute (expect deny if sensitive)
              </button>
              <button type="button" className="rounded-md border px-2 py-1 text-xs" style={{ borderColor: "var(--line)" }} onClick={() => execute(a.id, true)}>
                Execute with approval
              </button>
              {a.status !== "killed" && (
                <button type="button" className="rounded-md border border-red-500/40 px-2 py-1 text-xs text-red-200" onClick={() => kill(a.id)}>
                  Kill switch
                </button>
              )}
            </div>
          </li>
        ))}
        {items.length === 0 && (
          <li className="text-[color:var(--muted)]">No agents registered yet.</li>
        )}
      </ul>
    </div>
  );
}
