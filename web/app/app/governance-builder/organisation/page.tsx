"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { api } from "@/lib/api";

type Profile = {
  industry: string | null;
  sizeBand: string | null;
  operatingRegions: string[];
  jurisdictions: string[];
  description: string | null;
};

const SIZES = ["1-49", "50-249", "250-999", "1000-4999", "5000+"];
const EMPTY = { industry: "", sizeBand: "", operatingRegions: "", jurisdictions: "", description: "" };
const split = (value: string) => value.split(",").map((v) => v.trim()).filter(Boolean);
const field = "mt-1 w-full rounded-md border bg-transparent px-2 py-1.5 text-sm";
const border = { borderColor: "var(--line)" };

export default function OrganisationPage() {
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exists, setExists] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    api<{ profile: Profile | null }>("/api/v1/governance-builder/organisation").then((res) => {
      setLoading(false);
      if (res.error) return setError(res.error.message);
      const p = res.data?.profile;
      if (!p) return;
      setExists(true);
      setForm({
        industry: p.industry ?? "",
        sizeBand: p.sizeBand ?? "",
        operatingRegions: p.operatingRegions.join(", "),
        jurisdictions: p.jurisdictions.join(", "),
        description: p.description ?? "",
      });
    });
  }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    const res = await api("/api/v1/governance-builder/organisation", {
      method: "PATCH",
      body: JSON.stringify({
        industry: form.industry || null,
        sizeBand: form.sizeBand || null,
        operatingRegions: split(form.operatingRegions),
        jurisdictions: split(form.jurisdictions),
        description: form.description || null,
      }),
    });
    setSaving(false);
    if (res.error) return setError(res.error.message);
    setExists(true);
    setNotice("Organisation profile saved");
  }

  const set = (key: keyof typeof EMPTY) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  if (loading) return <p className="text-[color:var(--muted)]">Loading…</p>;

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
          Organisation Profile
        </h1>
        <p className="mt-2 text-sm text-[color:var(--muted)]">
          Context used to work out which governance requirements apply.
          {!exists && " Nothing has been recorded yet."}
        </p>
        <p className="mt-2 text-sm text-[color:var(--muted)]">
          Team members and roles are managed under{" "}
          <Link href="/app/admin/" className="underline">Administration</Link>.
        </p>
      </div>
      {error && <p className="text-sm text-red-300">{error}</p>}
      {notice && <p className="text-sm text-teal-200">{notice}</p>}

      <form onSubmit={save} className="space-y-4 rounded-xl border p-4" style={border}>
        <label className="block text-sm">
          Industry
          <input className={field} style={border} value={form.industry} onChange={set("industry")} />
        </label>
        <label className="block text-sm">
          Organisation size (people)
          <select className={field} style={border} value={form.sizeBand} onChange={set("sizeBand")}>
            <option value="">Not specified</option>
            {SIZES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          Operating regions (comma separated)
          <input className={field} style={border} value={form.operatingRegions} onChange={set("operatingRegions")} />
        </label>
        <label className="block text-sm">
          Regulatory jurisdictions (comma separated)
          <input className={field} style={border} value={form.jurisdictions} onChange={set("jurisdictions")} />
        </label>
        <label className="block text-sm">
          Description
          <textarea className={field} style={border} rows={3} value={form.description} onChange={set("description")} />
        </label>
        <button type="submit" disabled={saving} className="rounded-md border px-3 py-2 text-sm" style={border}>
          {saving ? "Saving…" : "Save profile"}
        </button>
      </form>
    </div>
  );
}
