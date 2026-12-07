"use client";

import { useEffect, useState } from "react";
import { AiGovSubnav } from "@/components/AiGovSubnav";
import { api } from "@/lib/api";

export default function CicdPage() {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [subject, setSubject] = useState("repo/finpilot@main");
  const [ticket, setTicket] = useState("CHG-1001");

  async function load() {
    const res = await api<{ items: Array<Record<string, unknown>> }>("/api/v1/ai-governance/cicd/gates");
    if (res.error) return setError(res.error.message);
    setItems(res.data?.items || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function evaluate() {
    const res = await api<{
      decision?: { decision?: string; reasons?: string[] };
      notice?: string;
    }>("/api/v1/ai-governance/cicd/gate", {
      method: "POST",
      body: JSON.stringify({
        gateType: "model_release",
        subjectRef: subject,
        changeTicket: ticket,
        requestedBy: "ci-bot",
      }),
    });
    if (res.error) return setError(res.error.message);
    const d = res.data?.decision;
    setNotice(
      `${(d?.decision || "?").toUpperCase()} — ${(d?.reasons || []).join("; ") || res.data?.notice || ""}`,
    );
    await load();
  }

  return (
    <div className="space-y-6">
      <AiGovSubnav />
      <div>
        <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
          Governance CI/CD
        </h1>
        <p className="mt-2 text-sm text-[color:var(--muted)]">
          Release gates via REST. Decisions are auditable and explainable. Example workflow:{" "}
          <code className="text-xs">docs/examples/github-actions-ai-gov-gate.yml</code>
        </p>
        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
        {notice && <p className="mt-3 text-sm text-teal-200">{notice}</p>}
      </div>

      <div className="grid gap-3 rounded-xl border p-4 sm:grid-cols-3" style={{ borderColor: "var(--line)" }}>
        <input
          className="rounded-md border bg-transparent px-2 py-1.5 text-sm"
          style={{ borderColor: "var(--line)" }}
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
        />
        <input
          className="rounded-md border bg-transparent px-2 py-1.5 text-sm"
          style={{ borderColor: "var(--line)" }}
          value={ticket}
          onChange={(e) => setTicket(e.target.value)}
        />
        <button type="button" className="rounded-md border px-3 py-2 text-sm" style={{ borderColor: "var(--line)" }} onClick={evaluate}>
          Evaluate gate
        </button>
      </div>

      <ul className="space-y-2 text-sm">
        {items.map((g) => (
          <li key={String(g.id)} className="rounded-xl border px-3 py-2" style={{ borderColor: "var(--line)" }}>
            {String(g.gateType)} · {String(g.subjectRef)} ·{" "}
            <strong>{String(g.decision)}</strong>
            {Array.isArray(g.reasons) && (g.reasons as string[]).length > 0
              ? ` — ${(g.reasons as string[]).join("; ")}`
              : ""}
          </li>
        ))}
        {items.length === 0 && <li className="text-[color:var(--muted)]">No gate decisions yet.</li>}
      </ul>
    </div>
  );
}
