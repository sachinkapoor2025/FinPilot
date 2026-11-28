"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type AppRow = {
  id: string;
  name: string;
  criticality: string;
  lifecycle: string;
  technicalDebtScore: number | null;
  languages: string[] | null;
};

export default function ApplicationsPage() {
  const [items, setItems] = useState<AppRow[]>([]);
  const [q, setQ] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [criticality, setCriticality] = useState("medium");

  async function load(search = q) {
    const res = await api<{ items: AppRow[] }>(
      `/api/v1/applications?q=${encodeURIComponent(search)}`,
    );
    if (res.error) {
      setError(res.error.message);
      return;
    }
    setError(null);
    setItems(res.data?.items || []);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function createApp(e: React.FormEvent) {
    e.preventDefault();
    const res = await api("/api/v1/applications", {
      method: "POST",
      body: JSON.stringify({ name, criticality, languages: [] }),
    });
    if (res.error) {
      setError(res.error.message);
      return;
    }
    setName("");
    await load();
  }

  return (
    <div>
      <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>
        Applications
      </h1>
      <p className="mt-2 text-[color:var(--muted)]">
        Application portfolio inventory with real CRUD against PostgreSQL (tenant-scoped).
      </p>

      <form onSubmit={createApp} className="mt-6 flex flex-wrap gap-3">
        <input
          className="rounded-md border bg-transparent px-3 py-2 text-sm"
          style={{ borderColor: "var(--line)" }}
          placeholder="Application name"
          value={name}
          required
          onChange={(e) => setName(e.target.value)}
        />
        <select
          className="rounded-md border bg-transparent px-3 py-2 text-sm"
          style={{ borderColor: "var(--line)" }}
          value={criticality}
          onChange={(e) => setCriticality(e.target.value)}
        >
          <option value="critical">critical</option>
          <option value="high">high</option>
          <option value="medium">medium</option>
          <option value="low">low</option>
        </select>
        <button
          type="submit"
          className="rounded-md px-4 py-2 text-sm font-semibold text-[#041018]"
          style={{ background: "var(--accent)" }}
        >
          Register
        </button>
      </form>

      <div className="mt-6 flex gap-2">
        <input
          className="flex-1 rounded-md border bg-transparent px-3 py-2 text-sm"
          style={{ borderColor: "var(--line)" }}
          placeholder="Search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <button
          type="button"
          className="rounded-md border px-4 py-2 text-sm"
          style={{ borderColor: "var(--line)" }}
          onClick={() => load()}
        >
          Search
        </button>
      </div>

      {error && <p className="mt-4 text-sm text-red-300">{error}</p>}

      <div className="mt-6 overflow-x-auto rounded-xl border" style={{ borderColor: "var(--line)" }}>
        <table className="w-full text-left text-sm">
          <thead className="text-[color:var(--muted)]">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Criticality</th>
              <th className="px-4 py-3">Lifecycle</th>
              <th className="px-4 py-3">Debt</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td className="px-4 py-6 text-[color:var(--muted)]" colSpan={5}>
                  No applications yet. Register one above.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.id} className="border-t" style={{ borderColor: "var(--line)" }}>
                  <td className="px-4 py-3">{item.name}</td>
                  <td className="px-4 py-3">{item.criticality}</td>
                  <td className="px-4 py-3">{item.lifecycle}</td>
                  <td className="px-4 py-3">{item.technicalDebtScore ?? "—"}</td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/app/applications/detail/?id=${item.id}`}
                      style={{ color: "var(--accent)" }}
                    >
                      Open
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
