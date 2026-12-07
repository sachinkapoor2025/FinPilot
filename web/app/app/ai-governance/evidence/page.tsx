"use client";

import { useEffect, useState } from "react";
import { AiGovSubnav } from "@/components/AiGovSubnav";
import { api } from "@/lib/api";

export default function EvidencePage() {
  const [nodes, setNodes] = useState<Array<Record<string, unknown>>>([]);
  const [edges, setEdges] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [label, setLabel] = useState("Control test evidence");

  async function load() {
    const res = await api<{
      nodes: Array<Record<string, unknown>>;
      edges: Array<Record<string, unknown>>;
    }>("/api/v1/ai-governance/evidence/graph");
    if (res.error) return setError(res.error.message);
    setNodes(res.data?.nodes || []);
    setEdges(res.data?.edges || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function addNode() {
    const res = await api<{ id?: string }>("/api/v1/ai-governance/evidence/nodes", {
      method: "POST",
      body: JSON.stringify({
        nodeType: "evidence",
        label,
        retentionClass: "audit",
        metadata: { source: "operator" },
      }),
    });
    if (res.error) return setError(res.error.message);
    setNotice("Evidence node created (unverified until review)");
    await load();
  }

  async function verify(id: string) {
    const res = await api(`/api/v1/ai-governance/evidence/nodes/${id}/verify`, {
      method: "POST",
      body: "{}",
    });
    if (res.error) return setError(res.error.message);
    setNotice("Node marked verified after review");
    await load();
  }

  return (
    <div className="space-y-6">
      <AiGovSubnav />
      <div>
        <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
          Evidence Centre
        </h1>
        <p className="mt-2 text-sm text-[color:var(--muted)]">
          Evidence graph nodes and edges. Integrity hashes recorded. Verification is explicit —
          never assumed because a record exists.
        </p>
        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
        {notice && <p className="mt-3 text-sm text-teal-200">{notice}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <input
            className="min-w-[16rem] rounded-md border bg-transparent px-2 py-1.5 text-sm"
            style={{ borderColor: "var(--line)" }}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
          <button type="button" className="rounded-md border px-3 py-2 text-sm" style={{ borderColor: "var(--line)" }} onClick={addNode}>
            Add evidence node
          </button>
        </div>
      </div>

      <h2 className="text-lg font-semibold">Nodes ({nodes.length})</h2>
      <ul className="space-y-2 text-sm">
        {nodes.map((n) => (
          <li
            key={String(n.id)}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2"
            style={{ borderColor: "var(--line)" }}
          >
            <span>
              {String(n.nodeType)} · {String(n.label)} · {String(n.verificationStatus)}
              {n.integrityHash ? ` · hash ${String(n.integrityHash).slice(0, 10)}…` : ""}
            </span>
            {n.verificationStatus !== "verified" && (
              <button
                type="button"
                className="rounded-md border px-2 py-1 text-xs"
                style={{ borderColor: "var(--line)" }}
                onClick={() => verify(String(n.id))}
              >
                Verify
              </button>
            )}
          </li>
        ))}
        {nodes.length === 0 && <li className="text-[color:var(--muted)]">No evidence nodes.</li>}
      </ul>

      <h2 className="text-lg font-semibold">Edges ({edges.length})</h2>
      <p className="text-sm text-[color:var(--muted)]">
        Use API <code>POST /evidence/edges</code> to link assets ↔ controls ↔ obligations ↔ tests.
      </p>
    </div>
  );
}
