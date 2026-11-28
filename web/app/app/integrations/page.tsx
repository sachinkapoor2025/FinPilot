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

  return (
    <div>
      <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
        Integrations
      </h1>
      <p className="mt-2 text-[color:var(--muted)]">
        Connector framework with honest status. Live sync requires credentials and implemented
        connectors — never shown as connected prematurely.
      </p>
      {error && <p className="mt-4 text-sm text-red-300">{error}</p>}
      {message && <p className="mt-4 text-sm" style={{ color: "var(--accent)" }}>{message}</p>}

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
