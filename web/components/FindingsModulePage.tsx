"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type Finding = {
  id: string;
  title: string;
  detail: string | null;
  severity: string;
  status: string;
  confidence: string;
  category: string | null;
  scanRunId: string | null;
  remediation: string | null;
};

export function FindingsModulePage({
  title,
  blurb,
  module,
}: {
  title: string;
  blurb: string;
  module: string;
}) {
  const [items, setItems] = useState<Finding[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const res = await api<{ items: Finding[]; total: number }>(
      `/api/v1/findings?module=${encodeURIComponent(module)}&status=all&pageSize=50`,
    );
    if (res.error) {
      setError(res.error.message);
      return;
    }
    setError(null);
    setItems(res.data?.items || []);
    setTotal(res.data?.total || 0);
  }

  useEffect(() => {
    load();
  }, [module]);

  async function setStatus(id: string, status: string) {
    const res = await api(`/api/v1/findings/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    if (res.error) {
      setError(res.error.message);
      return;
    }
    await load();
  }

  return (
    <div>
      <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
        {title}
      </h1>
      <p className="mt-2 text-[color:var(--muted)]">{blurb}</p>
      <p className="mt-4 text-sm text-[color:var(--muted)]">
        {total} findings · fed by serverless URL scans ·{" "}
        <Link href="/app/scans/" style={{ color: "var(--accent)" }}>
          Run a scan →
        </Link>
      </p>
      {error && <p className="mt-4 text-sm text-red-300">{error}</p>}
      <div className="mt-6 space-y-3">
        {items.map((item) => (
          <article
            key={item.id}
            className="rounded-xl border p-4"
            style={{ borderColor: "var(--line)", background: "rgba(12,26,46,0.45)" }}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-semibold">{item.title}</p>
              <p className="text-xs text-[color:var(--muted)]">
                {item.severity} · {item.status} · {item.confidence}
              </p>
            </div>
            {item.detail && (
              <p className="mt-2 text-sm text-[color:var(--muted)]">{item.detail}</p>
            )}
            {item.remediation && (
              <p className="mt-2 text-sm">Remediation: {item.remediation}</p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {item.scanRunId && (
                <Link
                  href={`/app/scans/detail/?id=${item.scanRunId}`}
                  className="text-sm"
                  style={{ color: "var(--accent)" }}
                >
                  Open scan →
                </Link>
              )}
              {item.status !== "closed" && (
                <button
                  type="button"
                  className="rounded-md border px-3 py-1 text-xs"
                  style={{ borderColor: "var(--line)" }}
                  onClick={() => setStatus(item.id, "closed")}
                >
                  Close
                </button>
              )}
              {item.status === "open" && (
                <button
                  type="button"
                  className="rounded-md border px-3 py-1 text-xs"
                  style={{ borderColor: "var(--line)" }}
                  onClick={() => setStatus(item.id, "triaged")}
                >
                  Triage
                </button>
              )}
            </div>
          </article>
        ))}
        {!items.length && (
          <p className="text-sm text-[color:var(--muted)]">
            No findings yet. Paste an application URL in Scans and run all scanners.
          </p>
        )}
      </div>
    </div>
  );
}
