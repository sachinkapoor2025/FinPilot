"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, openExport } from "@/lib/api";

type CaseRow = {
  id: string;
  caseNumber: string;
  title: string;
  status: string;
  severity: string;
  customerRef: string | null;
  summary: string | null;
  narrativeDraft: string | null;
  narrativeFinal: string | null;
  hypotheses: Array<{ text: string; confidence?: string; source: string }> | null;
  playbookProblemIds: string[] | null;
};

type Evidence = {
  id: string;
  label: string;
  content: string | null;
  citation: string | null;
  kind: string;
};

type Approval = {
  id: string;
  type: string;
  title: string;
  status: string;
};

type Run = {
  id: string;
  agentKey: string;
  modelId: string;
  status: string;
  startedAt: string;
};

export default function AmlCaseDetailPage() {
  const [caseId, setCaseId] = useState<string | null>(null);
  const [row, setRow] = useState<CaseRow | null>(null);
  const [evidence, setEvidence] = useState<Evidence[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [disclaimer, setDisclaimer] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [evLabel, setEvLabel] = useState("");
  const [evContent, setEvContent] = useState("");
  const [evCitation, setEvCitation] = useState("");
  const [busy, setBusy] = useState(false);

  async function load(id: string) {
    const res = await api<{
      case: CaseRow;
      evidence: Evidence[];
      agentRuns: Run[];
      approvals: Approval[];
      disclaimer: string;
    }>(`/api/v1/aml/cases/${id}`);
    if (res.error) {
      setError(res.error.message);
      return;
    }
    setError(null);
    setRow(res.data?.case || null);
    setEvidence(res.data?.evidence || []);
    setRuns(res.data?.agentRuns || []);
    setApprovals(res.data?.approvals || []);
    setDisclaimer(res.data?.disclaimer || "");
  }

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("id");
    if (!id) {
      setError("Missing case id");
      return;
    }
    setCaseId(id);
    load(id);
  }, []);

  async function addEvidence() {
    if (!caseId || !evLabel.trim()) return;
    setBusy(true);
    const res = await api(`/api/v1/aml/cases/${caseId}/evidence`, {
      method: "POST",
      body: JSON.stringify({
        label: evLabel.trim(),
        content: evContent.trim() || null,
        citation: evCitation.trim() || null,
        kind: "note",
      }),
    });
    setBusy(false);
    if (res.error) {
      setError(res.error.message);
      return;
    }
    setEvLabel("");
    setEvContent("");
    setEvCitation("");
    await load(caseId);
  }

  async function runAssist() {
    if (!caseId) return;
    setBusy(true);
    const res = await api(`/api/v1/aml/cases/${caseId}/assist`, { method: "POST", body: "{}" });
    setBusy(false);
    if (res.error) {
      setError(res.error.message);
      return;
    }
    await load(caseId);
  }

  async function requestSar() {
    if (!caseId) return;
    setBusy(true);
    const res = await api(`/api/v1/aml/cases/${caseId}/request-sar-approval`, {
      method: "POST",
      body: JSON.stringify({ note: "Requesting dual-control SAR narrative review" }),
    });
    setBusy(false);
    if (res.error) {
      setError(res.error.message);
      return;
    }
    await load(caseId);
  }

  if (error && !row) return <p className="text-red-300">{error}</p>;
  if (!row) return <p className="text-[color:var(--muted)]">Loading…</p>;

  return (
    <div>
      <Link href="/app/aml/" className="text-sm text-[color:var(--muted)]">
        ← AML cases
      </Link>
      <h1 className="mt-4 text-3xl" style={{ fontFamily: "var(--font-display)" }}>
        {row.title}
      </h1>
      <p className="mt-2 text-sm text-[color:var(--muted)]">
        {row.caseNumber} · {row.status} · {row.severity}
        {row.customerRef ? ` · ${row.customerRef}` : ""}
      </p>
      {disclaimer && (
        <p className="mt-4 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">
          {disclaimer}
        </p>
      )}
      {error && <p className="mt-4 text-sm text-red-300">{error}</p>}

      <section className="mt-8">
        <h2 className="text-lg font-semibold">Facts</h2>
        <p className="mt-2 whitespace-pre-wrap text-sm text-[color:var(--muted)]">
          {row.summary || "No summary"}
        </p>
      </section>

      <section className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Evidence</h2>
        </div>
        <div className="mt-3 space-y-2">
          {evidence.map((e) => (
            <article
              key={e.id}
              className="rounded-lg border p-3 text-sm"
              style={{ borderColor: "var(--line)" }}
            >
              <p className="font-medium">{e.label}</p>
              {e.citation && (
                <p className="text-xs text-[color:var(--muted)]">Citation: {e.citation}</p>
              )}
              {e.content && <p className="mt-1 text-[color:var(--muted)]">{e.content}</p>}
            </article>
          ))}
        </div>
        <div className="mt-4 grid gap-2">
          <input
            className="rounded-md border bg-transparent px-3 py-2 text-sm"
            style={{ borderColor: "var(--line)" }}
            placeholder="Evidence label"
            value={evLabel}
            onChange={(e) => setEvLabel(e.target.value)}
          />
          <input
            className="rounded-md border bg-transparent px-3 py-2 text-sm"
            style={{ borderColor: "var(--line)" }}
            placeholder="Citation / source ref"
            value={evCitation}
            onChange={(e) => setEvCitation(e.target.value)}
          />
          <textarea
            className="min-h-[70px] rounded-md border bg-transparent px-3 py-2 text-sm"
            style={{ borderColor: "var(--line)" }}
            placeholder="Evidence notes"
            value={evContent}
            onChange={(e) => setEvContent(e.target.value)}
          />
          <button
            type="button"
            disabled={busy}
            className="w-fit rounded-md border px-4 py-2 text-sm"
            style={{ borderColor: "var(--line)" }}
            onClick={addEvidence}
          >
            Add evidence
          </button>
        </div>
      </section>

      <section className="mt-8">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            className="rounded-md px-4 py-2 text-sm font-medium"
            style={{ background: "var(--accent)", color: "#04212a" }}
            onClick={runAssist}
          >
            Run AI investigation assist
          </button>
          <button
            type="button"
            disabled={busy}
            className="rounded-md border px-4 py-2 text-sm"
            style={{ borderColor: "var(--line)" }}
            onClick={requestSar}
          >
            Request SAR dual-control approval
          </button>
          <Link href="/app/approvals/" className="rounded-md border px-4 py-2 text-sm" style={{ borderColor: "var(--line)" }}>
            Open approvals queue
          </Link>
          <button
            type="button"
            disabled={busy}
            className="rounded-md border px-4 py-2 text-sm"
            style={{ borderColor: "var(--line)" }}
            onClick={async () => {
              try {
                await openExport(`/api/v1/exports/aml/${caseId}`);
              } catch (e) {
                setError(e instanceof Error ? e.message : "Export failed");
              }
            }}
          >
            Export / Print PDF
          </button>
        </div>
      </section>

      {row.narrativeDraft && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold">AI narrative draft</h2>
          <pre
            className="mt-3 overflow-auto whitespace-pre-wrap rounded-xl border p-4 text-sm"
            style={{ borderColor: "var(--line)", background: "rgba(12,26,46,0.45)" }}
          >
            {row.narrativeDraft}
          </pre>
        </section>
      )}

      {!!row.hypotheses?.length && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold">Hypotheses (labelled)</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-[color:var(--muted)]">
            {row.hypotheses.map((h, i) => (
              <li key={`${i}-${h.text.slice(0, 24)}`}>
                [{h.source}
                {h.confidence ? `/${h.confidence}` : ""}] {h.text}
              </li>
            ))}
          </ul>
        </section>
      )}

      {!!row.playbookProblemIds?.length && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold">Playbooks used</h2>
          <p className="mt-2 text-sm text-[color:var(--muted)]">
            {row.playbookProblemIds.join(", ")}
          </p>
        </section>
      )}

      <section className="mt-8 grid gap-6 sm:grid-cols-2">
        <div>
          <h2 className="text-lg font-semibold">Agent runs</h2>
          <ul className="mt-3 space-y-2 text-sm text-[color:var(--muted)]">
            {runs.map((r) => (
              <li key={r.id}>
                {r.agentKey} · {r.modelId} · {r.status}
              </li>
            ))}
            {!runs.length && <li>None yet</li>}
          </ul>
        </div>
        <div>
          <h2 className="text-lg font-semibold">Approvals on this case</h2>
          <ul className="mt-3 space-y-2 text-sm text-[color:var(--muted)]">
            {approvals.map((a) => (
              <li key={a.id}>
                {a.type} · {a.status} — {a.title}
              </li>
            ))}
            {!approvals.length && <li>None yet</li>}
          </ul>
        </div>
      </section>
    </div>
  );
}
