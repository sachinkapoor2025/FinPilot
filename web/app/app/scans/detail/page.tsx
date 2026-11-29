"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, openExport } from "@/lib/api";

type Finding = {
  id: string;
  module: string;
  title: string;
  severity: string;
  confidence: string;
  detail: string | null;
};

const MODULE_HREF: Record<string, string> = {
  risk: "/app/risk/",
  cyber: "/app/security/",
  cloud: "/app/cloud/",
  data: "/app/data/",
  ops: "/app/ops/",
  ai_gov: "/app/ai-governance/",
  credit: "/app/credit/",
  claims: "/app/claims/",
  aml: "/app/aml/",
  admin: "/app/admin/",
};

export default function ScanDetailPage() {
  const [data, setData] = useState<{
    run: {
      id: string;
      status: string;
      scores: Record<string, number> | null;
      summary: Record<string, unknown> | null;
      errorMessage: string | null;
    };
    target: { url: string; label: string | null } | null;
    findings: Finding[];
    disclaimer: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("id");
    if (!id) {
      setError("Missing scan id");
      return;
    }
    api<typeof data>(`/api/v1/scans/${id}`).then((res) => {
      if (res.error) {
        setError(res.error.message);
        return;
      }
      setData(res.data || null);
    });
  }, []);

  if (error && !data) return <p className="text-red-300">{error}</p>;
  if (!data) return <p className="text-[color:var(--muted)]">Loading…</p>;

  return (
    <div>
      <Link href="/app/scans/" className="text-sm text-[color:var(--muted)]">
        ← Scans
      </Link>
      <h1 className="mt-4 text-3xl" style={{ fontFamily: "var(--font-display)" }}>
        Scan result
      </h1>
      <p className="mt-2 text-sm text-[color:var(--muted)]">
        {data.target?.url} · {data.run.status}
        {data.run.scores?.overall != null ? ` · overall ${data.run.scores.overall}` : ""}
      </p>
      {data.disclaimer && (
        <p className="mt-4 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">
          {data.disclaimer}
        </p>
      )}
      {data.run.errorMessage && (
        <p className="mt-4 text-sm text-red-300">{data.run.errorMessage}</p>
      )}

      <button
        type="button"
        className="mt-4 rounded-md border px-4 py-2 text-sm"
        style={{ borderColor: "var(--line)" }}
        onClick={async () => {
          try {
            await openExport(`/api/v1/exports/scans/${data.run.id}`);
          } catch (e) {
            setError(e instanceof Error ? e.message : "Export failed");
          }
        }}
      >
        Export / Print PDF
      </button>

      <div className="mt-6 flex flex-wrap gap-3 text-sm">
        {Object.entries(data.run.scores || {}).map(([k, v]) => (
          <span
            key={k}
            className="rounded-md border px-3 py-1"
            style={{ borderColor: "var(--line)" }}
          >
            {k}: {v}
          </span>
        ))}
      </div>

      <h2 className="mt-8 text-lg font-semibold">
        Findings ({data.findings.length})
      </h2>
      <div className="mt-3 space-y-3">
        {data.findings.map((f) => (
          <article
            key={f.id}
            className="rounded-xl border p-4"
            style={{ borderColor: "var(--line)", background: "rgba(12,26,46,0.45)" }}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-semibold">{f.title}</p>
              <p className="text-xs text-[color:var(--muted)]">
                {f.module} · {f.severity} · {f.confidence}
              </p>
            </div>
            {f.detail && <p className="mt-2 text-sm text-[color:var(--muted)]">{f.detail}</p>}
            {MODULE_HREF[f.module] && (
              <Link
                href={MODULE_HREF[f.module]}
                className="mt-2 inline-block text-sm"
                style={{ color: "var(--accent)" }}
              >
                Open {f.module} module →
              </Link>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
