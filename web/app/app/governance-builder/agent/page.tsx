"use client";

import { useEffect, useState } from "react";
import { buttonClass, lineStyle } from "@/components/RecordForm";
import { PageTitle, RecordTable } from "@/components/RecordTable";
import { api } from "@/lib/api";
import { GB, send, useResource } from "@/lib/governance";

type Recommendation = {
  id: string; decisionNote: string | null; kind: string; title: string; detail: string; rationale: string; refs: string[]; basis: string; status: string;
};
type Scored = { category: string; description: string; inherent: number; inherentLevel: string; basis?: string };
type Assessment = {
  id: string; mode: string; model: string | null; aiError: string | null; createdAt: string;
  recommendations: Recommendation[];
  result: {
    summary: string | null; disclaimer: string;
    information: { verified: string[]; userProvided: string[]; assumptions: string[]; missing: string[] };
    steps: { step: number; name: string; reasoning: string }[];
    gaps: { frameworkId: string; ref: string; title: string; status: string; controls: string[] }[];
    existingRisks: Scored[]; proposedRisks: Scored[];
    roadmap: { phase: string; actions: string[] }[];
  };
};
type Summary = { id: string; aiSystemId: string; mode: string; createdAt: string };

const label = (v: string) => v.replaceAll("_", " ");

function Section({ title, children, open }: { title: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details open={open} className="rounded-xl border p-4" style={lineStyle}>
      <summary className="cursor-pointer text-lg" style={{ fontFamily: "var(--font-display)" }}>{title}</summary>
      <div className="mt-3 space-y-2 text-sm">{children}</div>
    </details>
  );
}

const List = ({ items }: { items: string[] }) =>
  items.length ? <ul className="list-disc pl-5">{items.map((i, n) => <li key={n}>{i}</li>)}</ul> : <p className="text-[color:var(--muted)]">None.</p>;

export default function GovernanceAgentPage() {
  const systems = useResource<{ items: { id: string; name: string }[] }>("/ai-systems?limit=100");
  const history = useResource<{ items: Summary[] }>("/assessments");
  const status = useResource<{ aiConfigured: boolean; model: string | null }>("/agent/status");
  const [systemId, setSystemId] = useState("");
  const [useAi, setUseAi] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [current, setCurrent] = useState<Assessment | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [deciding, setDeciding] = useState(false);
  const pending = current?.recommendations.filter((r) => r.status === "pending") ?? [];
  const systemName = (id: string) => systems.data?.items.find((s) => s.id === id)?.name ?? "—";

  useEffect(() => {
    if (!systemId && systems.data?.items.length) setSystemId(systems.data.items[0].id);
  }, [systems.data, systemId]);

  async function open(id: string) {
    const res = await api<Assessment>(`${GB}/assessments/${id}`);
    setError(res.error?.message ?? null);
    if (res.data) setCurrent(res.data);
    setSelected([]);
    setNotice(null);
  }

  async function decide(decision: "approved" | "rejected") {
    const verb = decision === "approved" ? "Approve" : "Reject";
    if (!window.confirm(`${verb} ${selected.length} recommendation(s)?`)) return;
    setDeciding(true);
    const failure = await send("/recommendations/decide", "POST", { ids: selected, decision, note: note.trim() || undefined });
    setDeciding(false);
    setNote("");
    await open(current!.id);
    setNotice(failure ?? (decision === "approved"
      ? "Approved. New items are in Risk Assessments, Controls and Policies."
      : "Rejected."));
  }

  async function run() {
    setRunning(true);
    setError(null);
    const res = await api<Assessment>(`${GB}/assessments`, { method: "POST", body: JSON.stringify({ aiSystemId: systemId, useAi }) });
    setRunning(false);
    if (res.error) return setError(res.error.message);
    setCurrent(res.data ?? null);
    setSelected([]);
    setNotice(null);
    history.reload();
  }

  const result = current?.result;

  return (
    <div className="space-y-6">
      <PageTitle title="Governance Builder Agent" hint="The AI Governance Architect drafts an assessment for you to review. Nothing changes until you approve it, and it cannot certify compliance." />
      <div className="space-y-3 rounded-xl border p-4" style={lineStyle}>
        <label className="block text-sm">
          AI system
          <select className="mt-1 block w-full rounded-md border bg-transparent px-2 py-1.5" style={lineStyle} value={systemId} onChange={(e) => setSystemId(e.target.value)}>
            {systems.data?.items.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" disabled={!status.data?.aiConfigured} checked={useAi} onChange={(e) => setUseAi(e.target.checked)} />
          <span>
            Add AI drafting{status.data?.model ? ` (${status.data.model})` : ""}. This sends this system&apos;s and your organisation&apos;s profile details to OpenAI.
            {status.data && !status.data.aiConfigured && " No API key is configured."}
          </span>
        </label>
        <button type="button" className={buttonClass} style={lineStyle} disabled={!systemId || running} onClick={run}>
          {running ? "Running…" : "Run assessment"}
        </button>
        {systems.data && !systems.data.items.length && <p className="text-sm">Add an AI system to the inventory first.</p>}
        {error && <p className="text-sm text-red-300">{error}</p>}
      </div>

      {current && result && (
        <div className="space-y-3">
          <p className="text-sm">
            <strong>{current.mode === "ai_assisted" ? `AI-assisted (${current.model})` : "Rule-based"}</strong> · {new Date(current.createdAt).toLocaleString()} · {result.disclaimer}
          </p>
          {current.aiError && <p className="text-sm text-amber-300">AI drafting failed, so this is rule-based only: {current.aiError}</p>}
          {result.summary && <p className="rounded-xl border p-4 text-sm" style={lineStyle}><strong>AI-generated summary:</strong> {result.summary}</p>}
          <Section title="Reasoning, step by step" open>
            <ol className="list-decimal pl-5">{result.steps.map((s) => <li key={s.step}><strong>{s.name}:</strong> {s.reasoning}</li>)}</ol>
          </Section>
          <Section title={`Recommendations (${pending.length} awaiting approval of ${current.recommendations.length})`} open>
            {pending.length > 0 && (
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={selected.length === Math.min(pending.length, 100)} onChange={(e) => setSelected(e.target.checked ? pending.slice(0, 100).map((r) => r.id) : [])} />
                  Select all pending
                </label>
                <input className="rounded-md border bg-transparent px-2 py-1.5" style={lineStyle} placeholder="Reason (optional)" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
                <button type="button" className={buttonClass} style={lineStyle} disabled={!selected.length || deciding} onClick={() => decide("approved")}>Approve selected</button>
                <button type="button" className={buttonClass} style={lineStyle} disabled={!selected.length || deciding} onClick={() => decide("rejected")}>Reject selected</button>
              </div>
            )}
            {notice && <p className="text-teal-200">{notice}</p>}
            <RecordTable
              items={current.recommendations}
              error={null}
              empty="No recommendations."
              columns={[
                { head: "Pick", cell: (r: Recommendation) => r.status === "pending" && (
                  <input type="checkbox" aria-label={`Select ${r.title}`} checked={selected.includes(r.id)} onChange={(e) => setSelected((s) => (e.target.checked ? [...s, r.id] : s.filter((id) => id !== r.id)))} />
                ) },
                { head: "Status", cell: (r: Recommendation) => <>{r.status}{r.decisionNote && <div className="text-xs">{r.decisionNote}</div>}</> },
                { head: "Type", cell: (r: Recommendation) => r.kind },
                { head: "Recommendation", cell: (r: Recommendation) => <><strong>{r.title}</strong><div>{r.detail}</div></> },
                { head: "Why", cell: (r: Recommendation) => <>{r.rationale}{r.refs.length > 0 && <div className="text-xs">Refs: {r.refs.join(", ")}</div>}</> },
                { head: "Source", cell: (r: Recommendation) => (r.basis === "ai" ? "AI-generated" : "Rule") },
              ]}
            />
          </Section>
          <Section title="Risks (scores from fixed rules)">
            <List items={[
              ...result.existingRisks.map((r) => `Registered · ${label(r.category)} · ${r.inherent} ${r.inherentLevel} · ${r.description}`),
              ...result.proposedRisks.map((r) => `Proposed${r.basis === "ai" ? " by AI" : ""} · ${label(r.category)} · ${r.inherent} ${r.inherentLevel} · ${r.description}`),
            ]} />
          </Section>
          <Section title="Gap analysis">
            <List items={result.gaps.map((g) => `${g.ref} · ${label(g.status)}${g.controls.length ? ` (${g.controls.join(", ")})` : ""} · ${g.title}`)} />
          </Section>
          <Section title="Roadmap">
            {result.roadmap.map((p) => <div key={p.phase}><strong>{p.phase}</strong><List items={p.actions} /></div>)}
          </Section>
          <Section title="What this is based on">
            <strong>Verified (accepted evidence)</strong><List items={result.information.verified} />
            <strong>User-provided, not verified</strong><List items={result.information.userProvided} />
            <strong>Assumptions</strong><List items={result.information.assumptions} />
            <strong>Missing information</strong><List items={result.information.missing} />
          </Section>
        </div>
      )}

      <h2 className="text-xl" style={{ fontFamily: "var(--font-display)" }}>Past assessments</h2>
      <RecordTable
        items={history.data?.items ?? null}
        error={history.error}
        empty="No assessments yet."
        columns={[
          { head: "Run", cell: (a: Summary) => <button type="button" className="underline" onClick={() => open(a.id)}>{new Date(a.createdAt).toLocaleString()}</button> },
          { head: "System", cell: (a: Summary) => systemName(a.aiSystemId) },
          { head: "Mode", cell: (a: Summary) => (a.mode === "ai_assisted" ? "AI-assisted" : "Rule-based") },
        ]}
      />
    </div>
  );
}
