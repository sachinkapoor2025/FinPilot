"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

export default function CapabilitiesPage() {
  const [coverage, setCoverage] = useState<Record<string, unknown> | null>(null);
  const [caps, setCaps] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      api<Record<string, unknown>>("/api/v1/capabilities/coverage"),
      api<{ capabilities: Array<Record<string, unknown>> }>("/api/v1/capabilities"),
    ]).then(([cov, reg]) => {
      if (cov.error || reg.error) {
        setError(cov.error?.message || reg.error?.message || "Failed");
        return;
      }
      setCoverage(cov.data || null);
      setCaps(reg.data?.capabilities || []);
    });
  }, []);

  return (
    <div>
      <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
        Product capability registry
      </h1>
      <p className="mt-2 text-[color:var(--muted)]">
        Maturity is honest. A screen alone is never marked production ready.
      </p>
      {error && <p className="mt-4 text-sm text-red-300">{error}</p>}
      {coverage && (
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <Stat label="Capabilities" value={String(coverage.totalCapabilities)} />
          <Stat label="Tested or better" value={String(coverage.testedOrBetter)} />
          <Stat label="Production ready" value={String(coverage.productionReady)} />
        </div>
      )}
      <div className="mt-8 space-y-3">
        {caps.map((c) => (
          <article
            key={String(c.id)}
            className="rounded-xl border p-4"
            style={{ borderColor: "var(--line)" }}
          >
            <p className="font-semibold">
              {String(c.id)} — {String(c.name)}
            </p>
            <p className="mt-2 text-sm text-[color:var(--muted)]">
              domain: {String(c.domain)} · maturity: {String(c.maturity)} · release:{" "}
              {String(c.releaseVersion)}
            </p>
            <p className="mt-2 text-sm text-[color:var(--muted)]">
              FE {String(c.frontend)} · BE {String(c.backend)} · DB {String(c.database)} · API{" "}
              {String(c.api)} · tests {String(c.testCoverage)}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border p-4" style={{ borderColor: "var(--line)" }}>
      <p className="text-xs uppercase tracking-[0.14em] text-[color:var(--muted)]">{label}</p>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
    </div>
  );
}
