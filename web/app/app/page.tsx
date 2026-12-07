"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type Kpi = {
  id: string;
  label: string;
  value: number | null;
  status: string;
  message?: string;
  source?: string;
};

function drillHref(source?: string): string | null {
  if (!source) return null;
  if (source.startsWith("/api/v1/applications")) return "/app/applications/";
  if (source.startsWith("/api/v1/aml")) return "/app/aml/";
  if (source.startsWith("/api/v1/credit")) return "/app/credit/";
  if (source.startsWith("/api/v1/claims")) return "/app/claims/";
  if (source.startsWith("/api/v1/approvals")) return "/app/approvals/";
  if (source.startsWith("/api/v1/scans")) return "/app/scans/";
  if (source.startsWith("/api/v1/ai-governance")) return "/app/ai-governance/";
  if (source.includes("module=cyber")) return "/app/security/";
  if (source.includes("module=risk")) return "/app/risk/";
  if (source.startsWith("/api/v1/findings")) return "/app/scans/";
  return null;
}

export default function OverviewPage() {
  const [kpis, setKpis] = useState<Kpi[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ kpis: Kpi[] }>("/api/v1/dashboard/overview").then((res) => {
      if (res.error) {
        setError(res.error.message);
        return;
      }
      setKpis(res.data?.kpis || []);
    });
  }, []);

  return (
    <div>
      <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
        Executive overview
      </h1>
      <p className="mt-2 text-[color:var(--muted)]">
        KPIs reflect enabled suites for this tenant (Finance Workbench and/or AI Governance).
        Toggle suites under Administration.
      </p>
      {error && <p className="mt-4 text-sm text-red-300">{error}</p>}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {kpis.map((kpi) => {
          const href = drillHref(kpi.source);
          return (
            <article
              key={kpi.id}
              className="rounded-xl border p-5"
              style={{ borderColor: "var(--line)", background: "rgba(12,26,46,0.55)" }}
            >
              <p className="text-xs uppercase tracking-[0.16em] text-[color:var(--muted)]">
                {kpi.label}
              </p>
              {kpi.status === "data_not_connected" ? (
                <p className="mt-3 text-sm text-[color:var(--muted)]">
                  {kpi.message || "Data not connected"}
                </p>
              ) : (
                <p className="mt-3 text-3xl font-semibold">{kpi.value}</p>
              )}
              {href && (
                <Link
                  href={href}
                  className="mt-3 inline-block text-sm"
                  style={{ color: "var(--accent)" }}
                >
                  Drill down →
                </Link>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
