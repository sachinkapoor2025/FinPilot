"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";

const style = { borderColor: "var(--line)" };

type Framework = {
  id: string;
  name: string;
  version: string;
  publisher: string;
  publishedOn: string;
  status: "current" | "superseded" | "draft";
  sourceUrl: string;
  retrievedOn: string;
  licenseNote: string;
  applicability: string;
  categories: { ref: string; title: string }[];
  requirements: { ref: string; categoryRef?: string; title?: string; text?: string; textOrigin?: string }[];
  recommendations: { id: string; refs: string[]; title: string; text: string }[];
  adoption: { applicabilityNote: string | null } | null;
};

export default function FrameworkDetailPage() {
  const [framework, setFramework] = useState<Framework | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const id = new URLSearchParams(window.location.search).get("id");
    if (!id) return setError("Missing framework id");
    const res = await api<Framework>(`/api/v1/governance-builder/frameworks/${encodeURIComponent(id)}`);
    if (res.error) return setError(res.error.message);
    setFramework(res.data ?? null);
    setNote(res.data?.adoption?.applicabilityNote ?? "");
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function change(method: "POST" | "DELETE") {
    setError(null);
    setNotice(null);
    const res = await api(`/api/v1/governance-builder/frameworks/${framework!.id}/adoption`, {
      method,
      body: method === "POST" ? JSON.stringify({ applicabilityNote: note.trim() || null }) : undefined,
    });
    if (res.error) return setError(res.error.message);
    setNotice(method === "POST" ? "Adoption saved" : "Adoption removed");
    load();
  }

  if (!framework) {
    return <p className={error ? "text-red-300" : "text-[color:var(--muted)]"}>{error ?? "Loading…"}</p>;
  }

  const groups = framework.categories.length
    ? framework.categories.map((c) => ({
        ...c,
        items: framework.requirements.filter((r) => r.categoryRef === c.ref),
      }))
    : [{ ref: "", title: "", items: framework.requirements }];

  return (
    <div className="space-y-6">
      <div>
        <Link href="/app/governance-builder/frameworks/" className="text-sm text-[color:var(--muted)]">
          ← Governance Frameworks
        </Link>
        <h1 className="mt-4 text-3xl" style={{ fontFamily: "var(--font-display)" }}>
          {framework.name}
        </h1>
        <p className="mt-2 text-sm text-[color:var(--muted)]">
          Version {framework.version} · {framework.status} · {framework.publisher} · published{" "}
          {framework.publishedOn}
        </p>
        <p className="mt-2 text-sm">{framework.applicability}</p>
        <p className="mt-2 text-xs text-[color:var(--muted)]">
          {framework.licenseNote}{" "}
          <a className="underline" href={framework.sourceUrl} target="_blank" rel="noreferrer">
            Official source
          </a>{" "}
          (checked {framework.retrievedOn})
        </p>
      </div>

      {framework.status !== "draft" && (
        <div className="space-y-3 rounded-xl border p-4" style={style}>
          <label className="block text-sm">
            How it applies to your organisation
            <textarea
              className="mt-1 w-full rounded-md border bg-transparent p-2"
              style={style}
              rows={2}
              maxLength={2000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <div className="flex gap-3">
            <button type="button" className="rounded-md border px-3 py-2 text-sm" style={style} onClick={() => change("POST")}>
              {framework.adoption ? "Update note" : "Adopt this version"}
            </button>
            {framework.adoption && (
              <button type="button" className="rounded-md border px-3 py-2 text-sm" style={style} onClick={() => change("DELETE")}>
                Remove adoption
              </button>
            )}
          </div>
          {notice && <p className="text-sm text-teal-200">{notice}</p>}
          {error && <p className="text-sm text-red-300">{error}</p>}
        </div>
      )}

      {framework.requirements.length > 0 ? (
        <section className="space-y-4">
          <h2 className="text-xl" style={{ fontFamily: "var(--font-display)" }}>Framework content</h2>
          {groups.map((g) => (
            <div key={g.ref || "all"} className="rounded-xl border p-4" style={style}>
              {g.ref && <h3 className="text-sm font-semibold">{g.ref}: {g.title}</h3>}
              <ul className="mt-2 space-y-2 text-sm">
                {g.items.map((r) => (
                  <li key={r.ref}>
                    <span className="font-medium">{r.ref}</span> {r.title}
                    {r.text && <span className="text-[color:var(--muted)]"> {r.text}</span>}
                    {r.textOrigin === "finpilot_summary" && (
                      <span className="text-xs text-[color:var(--muted)]"> (FinPilot summary)</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ) : (
        <p className="rounded-xl border p-4 text-sm text-[color:var(--muted)]" style={style}>
          No framework text is stored for this entry.
        </p>
      )}

      {framework.recommendations.length > 0 && (
        <section className="rounded-xl border p-4" style={style}>
          <h2 className="text-xl" style={{ fontFamily: "var(--font-display)" }}>FinPilot recommendations</h2>
          <p className="mt-1 text-xs text-[color:var(--muted)]">
            Our suggested actions. These are not part of the official framework.
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            {framework.recommendations.map((r) => (
              <li key={r.id}>
                <span className="font-medium">{r.title}</span>
                {r.refs.length > 0 && <span className="text-xs text-[color:var(--muted)]"> ({r.refs.join(", ")})</span>}
                : {r.text}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
