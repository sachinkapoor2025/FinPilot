"use client";

import { useEffect, useState } from "react";
import { AiGovSubnav } from "@/components/AiGovSubnav";
import { api } from "@/lib/api";

type Ctrl = {
  id: string;
  controlKey: string;
  name: string;
  category: string;
  lifecycleStatus: string;
  lastTestResult: string | null;
  effectivenessScore: number;
  lastTestedAt: string | null;
};

export default function ControlsPage() {
  const [items, setItems] = useState<Ctrl[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    const res = await api<{ items: Ctrl[] }>("/api/v1/ai-governance/controls/definitions");
    if (res.error) return setError(res.error.message);
    setError(null);
    setItems(res.data?.items || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function seed() {
    const res = await api<{ created?: number }>("/api/v1/ai-governance/controls/seed-definitions", {
      method: "POST",
      body: "{}",
    });
    if (res.error) return setError(res.error.message);
    setNotice(`Seeded ${res.data?.created ?? 0} control definitions (Built ≠ Pass)`);
    await load();
  }

  async function test(id: string, result: "pass" | "fail" | "evidence_missing") {
    const res = await api(`/api/v1/ai-governance/controls/${id}/test`, {
      method: "POST",
      body: JSON.stringify({
        result,
        evidenceRefs: result === "pass" ? ["manual-review"] : [],
        notes: `Operator recorded ${result}`,
      }),
    });
    if (res.error) return setError(res.error.message);
    setNotice(`Test recorded: ${result}`);
    await load();
  }

  return (
    <div className="space-y-6">
      <AiGovSubnav />
      <div>
        <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
          Control Assurance
        </h1>
        <p className="mt-2 text-sm text-[color:var(--muted)]">
          Structured definitions for the Top 100 catalogue. Effectiveness comes from tests and
          evidence — not from a row existing in the database.
        </p>
        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
        {notice && <p className="mt-3 text-sm text-teal-200">{notice}</p>}
        <button
          type="button"
          className="mt-4 rounded-md border px-3 py-2 text-sm"
          style={{ borderColor: "var(--line)" }}
          onClick={seed}
        >
          Seed Top-100 definitions
        </button>
      </div>

      <ul className="grid max-h-[40rem] gap-2 overflow-y-auto text-sm sm:grid-cols-2">
        {items.map((c) => (
          <li key={c.id} className="rounded-xl border px-3 py-2" style={{ borderColor: "var(--line)" }}>
            <div className="font-medium">
              {c.controlKey} — {c.name}
            </div>
            <div className="text-xs text-[color:var(--muted)]">
              {c.category} · lifecycle {c.lifecycleStatus} · last {c.lastTestResult || "untested"} ·
              score {c.effectivenessScore}
            </div>
            <div className="mt-2 flex flex-wrap gap-1">
              <button type="button" className="rounded-md border px-2 py-0.5 text-[10px]" style={{ borderColor: "var(--line)" }} onClick={() => test(c.id, "pass")}>
                Pass
              </button>
              <button type="button" className="rounded-md border px-2 py-0.5 text-[10px]" style={{ borderColor: "var(--line)" }} onClick={() => test(c.id, "fail")}>
                Fail
              </button>
              <button type="button" className="rounded-md border px-2 py-0.5 text-[10px]" style={{ borderColor: "var(--line)" }} onClick={() => test(c.id, "evidence_missing")}>
                Evidence missing
              </button>
            </div>
          </li>
        ))}
        {items.length === 0 && (
          <li className="text-[color:var(--muted)]">No definitions yet — seed the catalogue.</li>
        )}
      </ul>
    </div>
  );
}
