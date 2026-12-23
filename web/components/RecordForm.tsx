"use client";

import { useState, type FormEvent } from "react";

export const lineStyle = { borderColor: "var(--line)" };
export const buttonClass = "rounded-md border px-3 py-2 text-sm";
const input = "mt-1 w-full rounded-md border bg-transparent px-2 py-1.5 text-sm";

export type Option = { value: string; label: string };
export type FieldSpec = {
  name: string;
  label: string;
  kind?: "text" | "area" | "lines" | "select" | "multi" | "date" | "number";
  options?: Option[];
  required?: boolean;
};

export const options = (values: string[]): Option[] =>
  values.map((value) => ({ value, label: value.replaceAll("_", " ") }));

type Values = Record<string, unknown>;

/** Small schema-driven form. Empty optional values are sent as null; `onSubmit` returns an error or null. */
export function RecordForm({
  fields,
  initial,
  submitLabel,
  onSubmit,
}: {
  fields: FieldSpec[];
  initial?: Values;
  submitLabel: string;
  onSubmit: (values: Values) => Promise<string | null>;
}) {
  const [form, setForm] = useState<Record<string, string | string[]>>(() =>
    Object.fromEntries(
      fields.map((f) => {
        const value = initial?.[f.name];
        if (f.kind === "multi") return [f.name, (value as string[]) ?? []];
        if (f.kind === "lines") return [f.name, ((value as string[]) ?? []).join("\n")];
        const fallback = f.kind === "select" ? (f.options?.[0]?.value ?? "") : "";
        return [f.name, String(value ?? fallback)];
      }),
    ),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (name: string, value: string | string[]) => setForm((f) => ({ ...f, [name]: value }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    const values: Values = {};
    for (const f of fields) {
      const raw = form[f.name];
      if (f.kind === "multi") values[f.name] = raw;
      else if (f.kind === "lines") values[f.name] = (raw as string).split("\n").map((v) => v.trim()).filter(Boolean);
      else if (f.kind === "number") values[f.name] = Number(raw);
      else values[f.name] = (raw as string).trim() || null;
    }
    setBusy(true);
    setError(await onSubmit(values));
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2" style={lineStyle}>
      {fields.map((f) => (
        <label key={f.name} className={`text-sm ${f.kind === "area" || f.kind === "lines" ? "sm:col-span-2" : ""}`}>
          {f.label}
          {f.kind === "area" || f.kind === "lines" ? (
            <textarea className={input} style={lineStyle} rows={3} required={f.required} value={form[f.name] as string} onChange={(e) => set(f.name, e.target.value)} />
          ) : f.kind === "select" || f.kind === "multi" ? (
            <select
              className={input}
              style={lineStyle}
              required={f.required}
              multiple={f.kind === "multi"}
              value={form[f.name]}
              onChange={(e) =>
                set(f.name, f.kind === "multi" ? Array.from(e.target.selectedOptions, (o) => o.value) : e.target.value)
              }
            >
              {f.options?.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          ) : (
            <input
              className={input}
              style={lineStyle}
              type={f.kind ?? "text"}
              min={f.kind === "number" ? 0 : undefined}
              required={f.required}
              value={form[f.name] as string}
              onChange={(e) => set(f.name, e.target.value)}
            />
          )}
          {f.kind === "multi" && <span className="text-xs text-[color:var(--muted)]">Cmd-click to select several</span>}
        </label>
      ))}
      <div className="sm:col-span-2">
        {error && <p className="mb-2 text-sm text-red-300">{error}</p>}
        <button type="submit" disabled={busy} className={buttonClass} style={lineStyle}>
          {busy ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
