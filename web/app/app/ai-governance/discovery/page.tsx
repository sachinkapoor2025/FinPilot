"use client";

import { useEffect, useState } from "react";
import { AiGovSubnav } from "@/components/AiGovSubnav";
import { api } from "@/lib/api";

export default function DiscoveryPage() {
  const [connectors, setConnectors] = useState<Array<Record<string, unknown>>>([]);
  const [assets, setAssets] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    const [c, a] = await Promise.all([
      api<{ items: Array<Record<string, unknown>> }>("/api/v1/ai-governance/discovery/connectors"),
      api<{ items: Array<Record<string, unknown>> }>("/api/v1/ai-governance/discovery/assets"),
    ]);
    if (c.error || a.error) {
      setError(c.error?.message || a.error?.message || "Load failed");
      return;
    }
    setError(null);
    setConnectors(c.data?.items || []);
    setAssets(a.data?.items || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function seed() {
    const res = await api<{ created?: unknown[]; notice?: string }>(
      "/api/v1/ai-governance/discovery/connectors/seed",
      { method: "POST", body: "{}" },
    );
    if (res.error) return setError(res.error.message);
    setNotice(res.data?.notice || "Connectors seeded (capability declarations only)");
    await load();
  }

  async function run(id: string) {
    const res = await api<{ notice?: string; job?: { assetsFound?: number } }>(
      `/api/v1/ai-governance/discovery/connectors/${id}/run`,
      { method: "POST", body: "{}" },
    );
    if (res.error) return setError(res.error.message);
    setNotice(
      res.data?.notice ||
        `Scan finished — ${res.data?.job?.assetsFound ?? 0} assets. Empty ≠ no shadow AI.`,
    );
    await load();
  }

  async function promote(id: string) {
    const res = await api(`/api/v1/ai-governance/discovery/assets/${id}/promote`, {
      method: "POST",
      body: "{}",
    });
    if (res.error) return setError(res.error.message);
    setNotice("Asset promoted into use-case register");
    await load();
  }

  return (
    <div className="space-y-6">
      <AiGovSubnav />
      <div>
        <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
          Continuous AI Discovery
        </h1>
        <p className="mt-2 text-sm text-[color:var(--muted)]">
          Connector registry with declared capabilities, permissions, limitations, and coverage.
          Empty discovery does not mean there is no Shadow AI.
        </p>
        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
        {notice && <p className="mt-3 text-sm text-teal-200">{notice}</p>}
        <button
          type="button"
          className="mt-4 rounded-md border px-3 py-2 text-sm"
          style={{ borderColor: "var(--line)" }}
          onClick={seed}
        >
          Seed declared connectors
        </button>
      </div>

      <h2 className="text-lg font-semibold">Connectors</h2>
      <ul className="space-y-3 text-sm">
        {connectors.map((c) => (
          <li key={String(c.id)} className="rounded-xl border px-4 py-3" style={{ borderColor: "var(--line)" }}>
            <div className="font-medium">
              {String(c.name)} <span className="text-[color:var(--muted)]">({String(c.key)})</span>
            </div>
            <div className="mt-1 text-xs text-[color:var(--muted)]">
              status {String(c.status)} · can discover{" "}
              {Array.isArray(c.canDiscover) ? (c.canDiscover as string[]).join(", ") : "—"}
            </div>
            <p className="mt-1 text-xs text-[color:var(--muted)]">{String(c.limitations || "")}</p>
            <button
              type="button"
              className="mt-2 rounded-md border px-2 py-1 text-xs"
              style={{ borderColor: "var(--line)" }}
              onClick={() => run(String(c.id))}
            >
              Run discovery job
            </button>
          </li>
        ))}
        {connectors.length === 0 && (
          <li className="text-[color:var(--muted)]">No connectors declared.</li>
        )}
      </ul>

      <h2 className="text-lg font-semibold">Discovered assets</h2>
      <ul className="space-y-2 text-sm">
        {assets.map((a) => (
          <li
            key={String(a.id)}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2"
            style={{ borderColor: "var(--line)" }}
          >
            <span>
              {String(a.name)} · {String(a.status)} · confidence {String(a.confidence)}%
              {a.shadowSuspected ? " · shadow suspected" : ""}
            </span>
            {a.status !== "governed" && (
              <button
                type="button"
                className="rounded-md border px-2 py-1 text-xs"
                style={{ borderColor: "var(--line)" }}
                onClick={() => promote(String(a.id))}
              >
                Promote to register
              </button>
            )}
          </li>
        ))}
        {assets.length === 0 && (
          <li className="text-[color:var(--muted)]">
            No assets yet — run a connector. An empty result is not proof of clean coverage.
          </li>
        )}
      </ul>
    </div>
  );
}
