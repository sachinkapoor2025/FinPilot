"use client";

import type { ReactNode } from "react";
import { lineStyle } from "@/components/RecordForm";

export function RecordTable({
  items,
  error,
  empty,
  columns,
}: {
  items: { id: string }[] | null;
  error: string | null;
  empty: string;
  columns: { head: string; cell: (row: never) => ReactNode }[];
}) {
  if (error) return <p className="text-sm text-red-300">{error}</p>;
  if (!items) return <p className="text-[color:var(--muted)]">Loading…</p>;
  if (!items.length) {
    return <p className="rounded-xl border p-6 text-sm text-[color:var(--muted)]" style={lineStyle}>{empty}</p>;
  }
  return (
    <div className="overflow-x-auto rounded-xl border" style={lineStyle}>
      <table className="w-full text-left text-sm">
        <thead className="text-xs uppercase text-[color:var(--muted)]">
          <tr>{columns.map((c) => <th key={c.head} className="px-3 py-2">{c.head}</th>)}</tr>
        </thead>
        <tbody>
          {items.map((row) => (
            <tr key={row.id} className="border-t align-top" style={lineStyle}>
              {columns.map((c) => <td key={c.head} className="px-3 py-2">{c.cell(row as never)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function PageTitle({ title, hint }: { title: string; hint: string }) {
  return (
    <div>
      <h1 className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>{title}</h1>
      <p className="mt-2 text-sm text-[color:var(--muted)]">{hint}</p>
    </div>
  );
}
