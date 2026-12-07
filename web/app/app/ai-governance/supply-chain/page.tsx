"use client";

import { useEffect, useState } from "react";
import { AiGovSubnav } from "@/components/AiGovSubnav";
import { api } from "@/lib/api";

export default function SupplyChainPage() {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    const res = await api<{ items: Array<Record<string, unknown>> }>("/api/v1/ai-governance/supply-chain");
    if (res.error) return setError(res.error.message);
    setItems(res.data?.items || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function add(componentType: string, name: string, provider: string) {
    const res = await api("/api/v1/ai-governance/supply-chain", {
      method: "POST",
      body: JSON.stringify({
        componentType,
        name,
        provider,
        version: "1.0",
        license: "commercial",
        provenance: "vendor declaration — confidence medium",
        riskScore: 40,
      }),
    });
    if (res.error) return setError(res.error.message);
    setNotice(`Registered ${componentType}: ${name}`);
    await load();
  }

  return (
    <div className="space-y-6">
      <AiGovSubnav />
      <div>
        <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
          AI Supply Chain
        </h1>
        <p className="mt-2 text-sm text-[color:var(--muted)]">
          Models, datasets, frameworks, MCP servers, plugins, and subprocessors with provenance and
          risk scores. Source confidence is recorded — not invented.
        </p>
        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
        {notice && <p className="mt-3 text-sm text-teal-200">{notice}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className="rounded-md border px-3 py-2 text-sm" style={{ borderColor: "var(--line)" }} onClick={() => add("model", "gpt-class API", "OpenAI")}>
            Add model
          </button>
          <button type="button" className="rounded-md border px-3 py-2 text-sm" style={{ borderColor: "var(--line)" }} onClick={() => add("mcp_server", "filesystem MCP", "internal")}>
            Add MCP server
          </button>
          <button type="button" className="rounded-md border px-3 py-2 text-sm" style={{ borderColor: "var(--line)" }} onClick={() => add("vector_db", "pgvector", "self-hosted")}>
            Add vector DB
          </button>
        </div>
      </div>

      <ul className="space-y-2 text-sm">
        {items.map((i) => (
          <li key={String(i.id)} className="rounded-xl border px-3 py-2" style={{ borderColor: "var(--line)" }}>
            {String(i.componentType)} · {String(i.name)} · {String(i.provider)} · risk{" "}
            {String(i.riskScore)}
          </li>
        ))}
        {items.length === 0 && <li className="text-[color:var(--muted)]">No components registered.</li>}
      </ul>
    </div>
  );
}
