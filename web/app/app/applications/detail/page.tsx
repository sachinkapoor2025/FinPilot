"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type AppDetail = {
  id: string;
  name: string;
  description: string | null;
  criticality: string;
  lifecycle: string;
  hosting: string | null;
  languages: string[] | null;
  frameworks: string[] | null;
  technicalDebtScore: number | null;
  unsupportedTech: string[] | null;
  eolTech: string[] | null;
  migrationStrategy: string | null;
  modernisationNotes: string | null;
  riskScore: number | null;
};

export default function ApplicationDetailPage() {
  const [app, setApp] = useState<AppDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("id");
    if (!id) {
      setError("Missing application id");
      return;
    }
    api<AppDetail>(`/api/v1/applications/${id}`).then((res) => {
      if (res.error) {
        setError(res.error.message);
        return;
      }
      setApp(res.data || null);
    });
  }, []);

  if (error) return <p className="text-red-300">{error}</p>;
  if (!app) return <p className="text-[color:var(--muted)]">Loading…</p>;

  return (
    <div>
      <Link href="/app/applications/" className="text-sm text-[color:var(--muted)]">
        ← Applications
      </Link>
      <h1 className="mt-4 text-3xl" style={{ fontFamily: "var(--font-display)" }}>
        {app.name}
      </h1>
      <p className="mt-2 text-[color:var(--muted)]">{app.description || "No description"}</p>
      <dl className="mt-8 grid gap-4 sm:grid-cols-2">
        <Item label="Criticality" value={app.criticality} />
        <Item label="Lifecycle" value={app.lifecycle} />
        <Item label="Hosting" value={app.hosting || "—"} />
        <Item label="Risk score" value={String(app.riskScore ?? "—")} />
        <Item label="Technical debt" value={String(app.technicalDebtScore ?? "—")} />
        <Item label="6R strategy" value={app.migrationStrategy || "—"} />
        <Item label="Languages" value={(app.languages || []).join(", ") || "—"} />
        <Item label="Frameworks" value={(app.frameworks || []).join(", ") || "—"} />
        <Item label="Unsupported tech" value={(app.unsupportedTech || []).join(", ") || "—"} />
        <Item label="EOL tech" value={(app.eolTech || []).join(", ") || "—"} />
      </dl>
      {app.modernisationNotes && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold">Modernisation notes</h2>
          <p className="mt-2 text-[color:var(--muted)]">{app.modernisationNotes}</p>
        </section>
      )}
    </div>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border p-4" style={{ borderColor: "var(--line)" }}>
      <dt className="text-xs uppercase tracking-[0.14em] text-[color:var(--muted)]">{label}</dt>
      <dd className="mt-2">{value}</dd>
    </div>
  );
}
