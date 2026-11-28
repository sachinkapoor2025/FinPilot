"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

export default function ProblemDetailPage() {
  const [row, setRow] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("id");
    if (!id) {
      setError("Missing id");
      return;
    }
    api<Record<string, unknown>>(`/api/v1/problems/${id}`).then((res) => {
      if (res.error) {
        setError(res.error.message);
        return;
      }
      setRow(res.data || null);
    });
  }, []);

  if (error) return <p className="text-red-300">{error}</p>;
  if (!row) return <p className="text-[color:var(--muted)]">Loading…</p>;

  const scenario = (row.scenario || {}) as Record<string, unknown>;
  const factClasses = (scenario.factClasses || {}) as Record<string, unknown>;

  return (
    <div>
      <Link href="/app/problems/" className="text-sm text-[color:var(--muted)]">
        ← Problem library
      </Link>
      <h1 className="mt-4 text-3xl" style={{ fontFamily: "var(--font-display)" }}>
        {String(row.name)}
      </h1>
      <p className="mt-2 text-sm text-[color:var(--muted)]">{String(row.notice || "")}</p>
      <p className="mt-4 leading-relaxed text-[color:var(--muted)]">{String(row.description)}</p>
      <dl className="mt-8 grid gap-3 sm:grid-cols-2">
        <Item label="ID" value={String(row.id)} />
        <Item label="Category" value={String(row.category)} />
        <Item label="Severity" value={String(row.severity)} />
        <Item label="Automation level" value={String(row.automationLevel)} />
        <Item label="Module" value={String(row.moduleMapping)} />
        <Item label="Maturity" value={String(row.maturity)} />
      </dl>
      <section className="mt-8">
        <h2 className="text-xl font-semibold">Scenario fact classes</h2>
        <p className="mt-2 text-sm text-[color:var(--muted)]">
          AI hypotheses are never shown as confirmed incidents.
        </p>
        <pre
          className="mt-4 overflow-x-auto rounded-lg border p-4 text-xs"
          style={{ borderColor: "var(--line)" }}
        >
          {JSON.stringify(factClasses, null, 2)}
        </pre>
      </section>
      <section className="mt-8">
        <h2 className="text-xl font-semibold">Recommended remediation steps</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-[color:var(--muted)]">
          {((scenario.remediationSteps as string[]) || []).map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </section>
    </div>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border p-3" style={{ borderColor: "var(--line)" }}>
      <dt className="text-xs uppercase tracking-[0.14em] text-[color:var(--muted)]">{label}</dt>
      <dd className="mt-1">{value}</dd>
    </div>
  );
}
