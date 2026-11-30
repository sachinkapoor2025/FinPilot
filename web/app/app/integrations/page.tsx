"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type CatalogItem = { key: string; name: string; category: string; provider: string };
type Integration = {
  id: string;
  key: string;
  name: string;
  status: string;
  lastSyncAt: string | null;
  lastError: string | null;
  secretConfigured: boolean;
};

export default function IntegrationsPage() {
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [items, setItems] = useState<Integration[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [csv, setCsv] = useState(
    "title,customer_ref,severity,summary,source\nRapid cash structuring,CUST-1,high,Sample alert,tm_export",
  );
  const [pack, setPack] = useState("aml_kyc");

  async function refresh() {
    const [c, i] = await Promise.all([
      api<{ items: CatalogItem[] }>("/api/v1/integrations/catalog"),
      api<{ items: Integration[] }>("/api/v1/integrations"),
    ]);
    if (c.error || i.error) {
      setError(c.error?.message || i.error?.message || "Failed");
      return;
    }
    setCatalog(c.data?.items || []);
    setItems(i.data?.items || []);
  }

  useEffect(() => {
    refresh();
  }, []);

  async function add(key: string) {
    setMessage(null);
    const res = await api("/api/v1/integrations", {
      method: "POST",
      body: JSON.stringify({ key }),
    });
    if (res.error) {
      setError(res.error.message);
      return;
    }
    setError(null);
    setMessage(`Added ${key} as not_configured — not claimed connected.`);
    await refresh();
  }

  async function testConnection(id: string) {
    const res = await api<{ message: string }>(`/api/v1/integrations/${id}/test-connection`, {
      method: "POST",
      body: "{}",
    });
    setMessage(res.data?.message || res.error?.message || "Done");
    await refresh();
  }

  async function ingestCsv() {
    setError(null);
    const res = await api<{ created: number; notice?: string }>(
      `/api/v1/ingest/alerts?pack=${encodeURIComponent(pack)}`,
      {
        method: "POST",
        headers: { "content-type": "text/csv" },
        body: csv,
      },
    );
    if (res.error) {
      setError(res.error.message);
      return;
    }
    setMessage(res.data?.notice || `Ingested ${res.data?.created || 0} alerts`);
  }

  return (
    <div>
      <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
        Integrations
      </h1>
      <p className="mt-2 text-[color:var(--muted)]">
        Connector framework with honest status. Use CSV/JSON alert ingest until live TM credentials
        arrive — never shown as connected prematurely.
      </p>
      {error && <p className="mt-4 text-sm text-red-300">{error}</p>}
      {message && <p className="mt-4 text-sm" style={{ color: "var(--accent)" }}>{message}</p>}

      <section
        className="mt-8 rounded-xl border p-4"
        style={{ borderColor: "var(--line)", background: "rgba(12,26,46,0.45)" }}
      >
        <h2 className="text-lg font-semibold">Alert ingest (CSV bridge)</h2>
        <p className="mt-1 text-sm text-[color:var(--muted)]">
          Headers: title, customer_ref, severity, summary, source → investigation cases.
        </p>
        <select
          className="mt-3 rounded-md border bg-transparent px-3 py-2 text-sm"
          style={{ borderColor: "var(--line)" }}
          value={pack}
          onChange={(e) => setPack(e.target.value)}
        >
          <option value="aml_kyc">AML/KYC</option>
          <option value="credit">Credit</option>
          <option value="claims">Claims</option>
        </select>
        <textarea
          className="mt-3 min-h-[8rem] w-full rounded-md border bg-transparent px-3 py-2 font-mono text-xs"
          style={{ borderColor: "var(--line)" }}
          value={csv}
          onChange={(e) => setCsv(e.target.value)}
        />
        <button
          type="button"
          className="mt-3 rounded-md px-4 py-2 text-sm font-medium"
          style={{ background: "var(--accent)", color: "#04212a" }}
          onClick={ingestCsv}
        >
          Ingest CSV alerts
        </button>
      </section>

      <h2 className="mt-8 text-lg font-semibold">Catalog</h2>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {catalog.map((item) => (
          <button
            key={item.key}
            type="button"
            className="rounded-lg border p-3 text-left text-sm"
            style={{ borderColor: "var(--line)" }}
            onClick={() => add(item.key)}
          >
            <p className="font-semibold">{item.name}</p>
            <p className="text-[color:var(--muted)]">
              {item.category} · {item.provider}
            </p>
          </button>
        ))}
      </div>

      <h2 className="mt-8 text-lg font-semibold">Configured for tenant</h2>
      <div className="mt-3 space-y-3">
        {items.length === 0 ? (
          <p className="text-[color:var(--muted)]">None yet.</p>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"
              style={{ borderColor: "var(--line)" }}
            >
              <div>
                <p className="font-semibold">{item.name}</p>
                <p className="text-sm text-[color:var(--muted)]">
                  status: {item.status} · secret: {item.secretConfigured ? "ref set" : "missing"} ·
                  last sync: {item.lastSyncAt || "—"}
                </p>
                {item.lastError && (
                  <p className="mt-1 text-xs text-[color:var(--muted)]">{item.lastError}</p>
                )}
              </div>
              <button
                type="button"
                className="rounded-md border px-3 py-2 text-sm"
                style={{ borderColor: "var(--line)" }}
                onClick={() => testConnection(item.id)}
              >
                Test connection
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
