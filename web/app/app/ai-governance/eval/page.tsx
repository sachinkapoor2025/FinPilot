"use client";

import { useEffect, useState } from "react";
import { AiGovSubnav } from "@/components/AiGovSubnav";
import { api } from "@/lib/api";

export default function EvalPage() {
  const [suites, setSuites] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    const res = await api<{ items: Array<Record<string, unknown>> }>("/api/v1/ai-governance/eval/suites");
    if (res.error) return setError(res.error.message);
    setSuites(res.data?.items || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function createSuite() {
    const res = await api("/api/v1/ai-governance/eval/suites", {
      method: "POST",
      body: JSON.stringify({
        name: "Release quality gate",
        metrics: ["accuracy", "groundedness", "toxicity", "latency_ms"],
        thresholds: { accuracy: 0.8, groundedness: 0.75, toxicity: 0.05 },
        goldenDatasetRef: "golden/v1",
        notes: "LLM judge is assistive only — human review required for release.",
      }),
    });
    if (res.error) return setError(res.error.message);
    setNotice("Eval suite created");
    await load();
  }

  async function run(suiteId: string) {
    const res = await api<{ notice?: string; run?: { passed?: boolean } }>(
      "/api/v1/ai-governance/eval/runs",
      {
        method: "POST",
        body: JSON.stringify({
          suiteId,
          targetRef: "prompt:prod-v1",
          scores: { accuracy: 0.82, groundedness: 0.7, toxicity: 0.01, latency_ms: 420 },
          judgeType: "human",
          samplingMethod: "stratified 5% of golden set",
        }),
      },
    );
    if (res.error) return setError(res.error.message);
    setNotice(
      res.data?.notice ||
        `Run ${res.data?.run?.passed ? "passed" : "failed"} gates (human/sampling documented)`,
    );
    await load();
  }

  return (
    <div className="space-y-6">
      <AiGovSubnav />
      <div>
        <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
          AI Evaluation & Quality
        </h1>
        <p className="mt-2 text-sm text-[color:var(--muted)]">
          Golden datasets, thresholds, and release gates. LLM-as-judge is never treated as
          infallible ground truth.
        </p>
        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
        {notice && <p className="mt-3 text-sm text-teal-200">{notice}</p>}
        <button
          type="button"
          className="mt-4 rounded-md border px-3 py-2 text-sm"
          style={{ borderColor: "var(--line)" }}
          onClick={createSuite}
        >
          Create sample suite
        </button>
      </div>

      <ul className="space-y-3 text-sm">
        {suites.map((s) => (
          <li key={String(s.id)} className="rounded-xl border px-4 py-3" style={{ borderColor: "var(--line)" }}>
            <div className="font-medium">{String(s.name)}</div>
            <div className="text-xs text-[color:var(--muted)]">
              metrics {Array.isArray(s.metrics) ? (s.metrics as string[]).join(", ") : "—"}
            </div>
            <button
              type="button"
              className="mt-2 rounded-md border px-2 py-1 text-xs"
              style={{ borderColor: "var(--line)" }}
              onClick={() => run(String(s.id))}
            >
              Record evaluation run
            </button>
          </li>
        ))}
        {suites.length === 0 && <li className="text-[color:var(--muted)]">No suites yet.</li>}
      </ul>
    </div>
  );
}
