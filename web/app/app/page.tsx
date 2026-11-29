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
        KPIs come from live APIs. Modules that are not connected show an honest empty state.
      </p>
      {error && <p className="mt-4 text-sm text-red-300">{error}</p>}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {kpis.map((kpi) => (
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
            {kpi.source?.startsWith("/api/v1/applications") && (
              <Link href="/app/applications/" className="mt-3 inline-block text-sm" style={{ color: "var(--accent)" }}>
                Drill down →
              </Link>
            )}
            {kpi.source?.startsWith("/api/v1/aml") && (
              <Link href="/app/aml/" className="mt-3 inline-block text-sm" style={{ color: "var(--accent)" }}>
                Drill down →
              </Link>
            )}
            {kpi.source?.startsWith("/api/v1/approvals") && (
              <Link href="/app/approvals/" className="mt-3 inline-block text-sm" style={{ color: "var(--accent)" }}>
                Drill down →
              </Link>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
