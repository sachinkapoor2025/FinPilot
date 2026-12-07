"use client";

import { useEffect, useState } from "react";
import { AiGovSubnav } from "@/components/AiGovSubnav";
import { api } from "@/lib/api";

export default function RegulatoryPage() {
  const [frameworks, setFrameworks] = useState<Array<Record<string, unknown>>>([]);
  const [obligations, setObligations] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    const res = await api<{
      frameworks: Array<Record<string, unknown>>;
      obligations: Array<Record<string, unknown>>;
      notice?: string;
    }>("/api/v1/ai-governance/regulatory/frameworks");
    if (res.error) return setError(res.error.message);
    setFrameworks(res.data?.frameworks || []);
    setObligations(res.data?.obligations || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function seed() {
    const res = await api<{ notice?: string }>("/api/v1/ai-governance/regulatory/seed", {
      method: "POST",
      body: "{}",
    });
    if (res.error) return setError(res.error.message);
    setNotice(res.data?.notice || "Frameworks seeded — not legal advice");
    await load();
  }

  return (
    <div className="space-y-6">
      <AiGovSubnav />
      <div>
        <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
          Regulatory Intelligence
        </h1>
        <p className="mt-2 text-sm text-[color:var(--muted)]">
          Versioned frameworks and obligations with source URLs and effective dates. Mappings are
          operational aids — not certification or legal advice.
        </p>
        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
        {notice && <p className="mt-3 text-sm text-teal-200">{notice}</p>}
        <button
          type="button"
          className="mt-4 rounded-md border px-3 py-2 text-sm"
          style={{ borderColor: "var(--line)" }}
          onClick={seed}
        >
          Seed frameworks
        </button>
      </div>

      <h2 className="text-lg font-semibold">Frameworks</h2>
      <ul className="space-y-2 text-sm">
        {frameworks.map((f) => (
          <li key={String(f.id)} className="rounded-xl border px-3 py-2" style={{ borderColor: "var(--line)" }}>
            {String(f.name)} · {String(f.jurisdiction)} · v{String(f.version)}
            {f.effectiveDate ? ` · effective ${String(f.effectiveDate)}` : ""}
            {f.sourceUrl ? (
              <div className="text-xs text-[color:var(--muted)]">{String(f.sourceUrl)}</div>
            ) : null}
          </li>
        ))}
        {frameworks.length === 0 && (
          <li className="text-[color:var(--muted)]">No frameworks seeded.</li>
        )}
      </ul>

      <h2 className="text-lg font-semibold">Obligations</h2>
      <ul className="space-y-2 text-sm text-[color:var(--muted)]">
        {obligations.map((o) => (
          <li key={String(o.id)}>
            {String(o.reference)} — {String(o.title)} · {String(o.status)}
          </li>
        ))}
        {obligations.length === 0 && <li>No obligations yet.</li>}
      </ul>
    </div>
  );
}
