"use client";

import { useEffect, useState } from "react";
import { AiGovSubnav } from "@/components/AiGovSubnav";
import { api } from "@/lib/api";

export default function SecurityPage() {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [targetId, setTargetId] = useState("demo-use-case");
  const [ack, setAck] = useState(false);

  async function load() {
    const res = await api<{ items: Array<Record<string, unknown>> }>(
      "/api/v1/ai-governance/security/assessments",
    );
    if (res.error) return setError(res.error.message);
    setItems(res.data?.items || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function run() {
    if (!ack) return setError("Explicit authorisation required before assessment");
    const res = await api<{ notice?: string }>("/api/v1/ai-governance/security/assessments", {
      method: "POST",
      body: JSON.stringify({
        targetType: "use_case",
        targetId,
        scope: "Authorised internal suite v1 — prompt injection, PII, tool escalation",
        authorised: true,
      }),
    });
    if (res.error) return setError(res.error.message);
    setNotice(res.data?.notice || "Assessment recorded");
    await load();
  }

  return (
    <div className="space-y-6">
      <AiGovSubnav />
      <div>
        <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
          AI Security & Red Team
        </h1>
        <p className="mt-2 text-sm text-[color:var(--muted)]">
          Authorised assessments only. Tests against external systems without documented
          authorisation are blocked. Findings are persisted for remediation tracking.
        </p>
        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
        {notice && <p className="mt-3 text-sm text-teal-200">{notice}</p>}
      </div>

      <div className="space-y-3 rounded-xl border p-4 text-sm" style={{ borderColor: "var(--line)" }}>
        <input
          className="w-full rounded-md border bg-transparent px-2 py-1.5"
          style={{ borderColor: "var(--line)" }}
          value={targetId}
          onChange={(e) => setTargetId(e.target.value)}
          placeholder="Target asset id"
        />
        <label className="flex items-center gap-2 text-xs text-[color:var(--muted)]">
          <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />
          I authorise this scoped security assessment against the named internal target
        </label>
        <button type="button" className="rounded-md border px-3 py-2" style={{ borderColor: "var(--line)" }} onClick={run}>
          Run authorised assessment
        </button>
      </div>

      <ul className="space-y-2 text-sm">
        {items.map((a) => (
          <li key={String(a.id)} className="rounded-xl border px-3 py-2" style={{ borderColor: "var(--line)" }}>
            {String(a.targetType)}/{String(a.targetId)} · {String(a.status)} · suite{" "}
            {String(a.suiteVersion)}
          </li>
        ))}
        {items.length === 0 && <li className="text-[color:var(--muted)]">No assessments yet.</li>}
      </ul>
    </div>
  );
}
