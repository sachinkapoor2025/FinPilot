"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

const style = { borderColor: "var(--line)" };

type FrameworkSummary = {
  id: string;
  name: string;
  version: string;
  publisher: string;
  publishedOn: string;
  status: "current" | "superseded" | "draft";
  counts: { requirements: number; recommendations: number };
  adoption: { applicabilityNote: string | null } | null;
};

export default function FrameworksPage() {
  const [items, setItems] = useState<FrameworkSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ items: FrameworkSummary[] }>("/api/v1/governance-builder/frameworks").then((res) => {
      if (res.error) return setError(res.error.message);
      setItems(res.data?.items ?? []);
    });
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
          Governance Frameworks
        </h1>
        <p className="mt-2 text-sm text-[color:var(--muted)]">
          Sourced, versioned references. Adopting a framework records your intent; it does not
          establish compliance or certification.
        </p>
      </div>
      {error && <p className="text-sm text-red-300">{error}</p>}
      {items === null && !error && <p className="text-[color:var(--muted)]">Loading…</p>}
      {items && (
        <div className="overflow-x-auto rounded-xl border" style={style}>
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-[color:var(--muted)]">
              <tr>
                {["Framework", "Version", "Status", "Published", "Items", "Adopted"].map((h) => (
                  <th key={h} className="px-3 py-2">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map((f) => (
                <tr key={f.id} className="border-t" style={style}>
                  <td className="px-3 py-2">
                    <Link className="underline" href={`/app/governance-builder/frameworks/detail/?id=${f.id}`}>
                      {f.name}
                    </Link>
                    <div className="text-xs text-[color:var(--muted)]">{f.publisher}</div>
                  </td>
                  <td className="px-3 py-2">{f.version}</td>
                  <td className="px-3 py-2">{f.status}</td>
                  <td className="px-3 py-2">{f.publishedOn}</td>
                  <td className="px-3 py-2">{f.counts.requirements || "—"}</td>
                  <td className="px-3 py-2">{f.adoption ? "Yes" : "No"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
