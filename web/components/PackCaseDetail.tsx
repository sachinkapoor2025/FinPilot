"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type CaseRow = {
  id: string;
  caseNumber: string;
  title: string;
  status: string;
  severity: string;
  summary: string | null;
  narrativeDraft: string | null;
  customerRef: string | null;
};

export function PackCaseDetail(props: {
  apiBase: string;
  listHref: string;
  listLabel: string;
}) {
  const params = useSearchParams();
  const id = params.get("id");
  const [row, setRow] = useState<CaseRow | null>(null);
  const [evidence, setEvidence] = useState<Array<{ id: string; label: string }>>([]);
  const [label, setLabel] = useState("");
  const [content, setContent] = useState("");
  const [assistOut, setAssistOut] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    if (!id) return;
    const res = await api<{ case: CaseRow; evidence: Array<{ id: string; label: string }> }>(
      `${props.apiBase}/cases/${id}`,
    );
    if (res.error || !res.data) {
      setError(res.error?.message || "Not found");
      return;
    }
    setRow(res.data.case);
    setEvidence(res.data.evidence || []);
    setAssistOut(res.data.case.narrativeDraft);
  }

  useEffect(() => {
    load();
  }, [id, props.apiBase]);

  async function addEvidence() {
    if (!id || !label.trim()) return;
    const res = await api(`${props.apiBase}/cases/${id}/evidence`, {
      method: "POST",
      body: JSON.stringify({ label: label.trim(), content: content.trim() || null }),
    });
    if (res.error) {
      setError(res.error.message);
      return;
    }
    setLabel("");
    setContent("");
    await load();
  }

  async function runAssist() {
    if (!id) return;
    setError(null);
    const res = await api<{ assist: { narrativeDraft: string } }>(
      `${props.apiBase}/cases/${id}/assist`,
      { method: "POST", body: "{}" },
    );
    if (res.error) {
      setError(res.error.message);
      return;
    }
    setAssistOut(res.data?.assist.narrativeDraft || null);
    await load();
  }

  async function requestApproval() {
    if (!id) return;
    const res = await api<{ notice?: string }>(`${props.apiBase}/cases/${id}/request-approval`, {
      method: "POST",
      body: "{}",
    });
    if (res.error) {
      setError(res.error.message);
      return;
    }
    setNotice(res.data?.notice || "Approval requested");
    await load();
  }

  if (!id) {
    return <p className="text-sm text-red-300">Missing case id</p>;
  }

  return (
    <div>
      <Link href={props.listHref} className="text-sm" style={{ color: "var(--accent)" }}>
        ← {props.listLabel}
      </Link>
      {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
      {notice && <p className="mt-3 text-sm text-teal-200">{notice}</p>}
      {row && (
        <>
          <h1 className="mt-4 text-3xl" style={{ fontFamily: "var(--font-display)" }}>
            {row.caseNumber}
          </h1>
          <p className="mt-2 text-[color:var(--muted)]">
            {row.title} · {row.status} · {row.severity}
            {row.customerRef ? ` · ${row.customerRef}` : ""}
          </p>
          {row.summary && <p className="mt-4 text-sm whitespace-pre-wrap">{row.summary}</p>}

          <section className="mt-8">
            <h2 className="text-lg font-semibold">Evidence</h2>
            <ul className="mt-2 space-y-1 text-sm text-[color:var(--muted)]">
              {evidence.map((e) => (
                <li key={e.id}>{e.label}</li>
              ))}
            </ul>
            <div className="mt-3 grid gap-2">
              <input
                className="rounded-md border bg-transparent px-3 py-2 text-sm"
                style={{ borderColor: "var(--line)" }}
                placeholder="Evidence label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
              />
              <textarea
                className="rounded-md border bg-transparent px-3 py-2 text-sm"
                style={{ borderColor: "var(--line)" }}
                placeholder="Content"
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />
              <button
                type="button"
                className="w-fit rounded-md px-3 py-2 text-sm"
                style={{ background: "var(--accent)", color: "#04212a" }}
                onClick={addEvidence}
              >
                Add evidence
              </button>
            </div>
          </section>

          <section className="mt-8">
            <h2 className="text-lg font-semibold">AI assist (suggestion-only)</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className="rounded-md px-3 py-2 text-sm"
                style={{ background: "var(--accent)", color: "#04212a" }}
                onClick={runAssist}
              >
                Run assist
              </button>
              <button
                type="button"
                className="rounded-md border px-3 py-2 text-sm"
                style={{ borderColor: "var(--line)" }}
                onClick={requestApproval}
              >
                Request dual-control approval
              </button>
            </div>
            {assistOut && (
              <pre
                className="mt-4 max-h-[28rem] overflow-auto whitespace-pre-wrap rounded-xl border p-4 text-sm"
                style={{ borderColor: "var(--line)" }}
              >
                {assistOut}
              </pre>
            )}
          </section>
        </>
      )}
    </div>
  );
}
