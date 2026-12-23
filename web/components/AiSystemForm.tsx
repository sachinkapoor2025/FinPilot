"use client";

import { useEffect, useState, type FormEvent } from "react";
import { api } from "@/lib/api";

export type AiSystem = {
  id: string;
  name: string;
  description: string | null;
  businessPurpose: string | null;
  ownerUserId: string | null;
  department: string | null;
  modelProvider: string | null;
  modelName: string | null;
  modelVersion: string | null;
  deploymentType: string;
  dataSources: string[];
  personalDataUsage: string;
  personalDataDetails: string | null;
  externalIntegrations: string[];
  userGroups: string[];
  geographies: string[];
  businessImpact: string;
  humanOversight: string | null;
  lifecycleStatus: string;
  missingInformation: string[];
  updatedAt: string;
};

type Kind = "text" | "area" | "list" | "select";
type Field = { key: keyof AiSystem; label: string; kind: Kind; options?: string[] };

const FIELDS: Field[] = [
  { key: "name", label: "System name", kind: "text" },
  { key: "lifecycleStatus", label: "Lifecycle status", kind: "select", options: ["planned", "development", "testing", "production", "suspended", "retired"] },
  { key: "description", label: "Description", kind: "area" },
  { key: "businessPurpose", label: "Business purpose", kind: "area" },
  { key: "department", label: "Department", kind: "text" },
  { key: "businessImpact", label: "Business impact", kind: "select", options: ["unknown", "low", "medium", "high", "critical"] },
  { key: "modelProvider", label: "AI model provider", kind: "text" },
  { key: "modelName", label: "Model", kind: "text" },
  { key: "modelVersion", label: "Model version", kind: "text" },
  { key: "deploymentType", label: "Deployment type", kind: "select", options: ["unknown", "saas", "cloud_hosted", "on_premises", "embedded_vendor", "api_integration"] },
  { key: "dataSources", label: "Data sources (comma separated)", kind: "list" },
  { key: "personalDataUsage", label: "Personal data usage", kind: "select", options: ["unknown", "none", "personal", "special_category"] },
  { key: "personalDataDetails", label: "Personal data details", kind: "area" },
  { key: "externalIntegrations", label: "External integrations (comma separated)", kind: "list" },
  { key: "userGroups", label: "User groups (comma separated)", kind: "list" },
  { key: "geographies", label: "Geographic deployment (comma separated)", kind: "list" },
  { key: "humanOversight", label: "Human oversight arrangements", kind: "area" },
];

const style = { borderColor: "var(--line)" };
const input = "mt-1 w-full rounded-md border bg-transparent px-2 py-1.5 text-sm";

function toForm(system?: AiSystem) {
  const form: Record<string, string> = { ownerUserId: system?.ownerUserId ?? "" };
  for (const f of FIELDS) {
    const value = system?.[f.key];
    form[f.key] = Array.isArray(value)
      ? value.join(", ")
      : String(value ?? (f.kind === "select" ? f.options![0] : ""));
  }
  return form;
}

function toPayload(form: Record<string, string>) {
  const payload: Record<string, unknown> = { ownerUserId: form.ownerUserId || null };
  for (const f of FIELDS) {
    const value = form[f.key].trim();
    if (f.kind === "list") payload[f.key] = value.split(",").map((v) => v.trim()).filter(Boolean);
    else if (f.kind === "select" || f.key === "name") payload[f.key] = value;
    else payload[f.key] = value || null;
  }
  return payload;
}

/** Creates a system when `system` is omitted, otherwise edits it. */
export function AiSystemForm({ system, onSaved }: { system?: AiSystem; onSaved: (s: AiSystem) => void }) {
  const [form, setForm] = useState(() => toForm(system));
  const [members, setMembers] = useState<Array<{ id: string; displayName: string }>>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ items: Array<{ id: string; displayName: string }> }>("/api/v1/governance-builder/members").then(
      (res) => setMembers(res.data?.items ?? []),
    );
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const res = await api<AiSystem>(
      `/api/v1/governance-builder/ai-systems${system ? `/${system.id}` : ""}`,
      { method: system ? "PATCH" : "POST", body: JSON.stringify(toPayload(form)) },
    );
    setSaving(false);
    if (res.error || !res.data) return setError(res.error?.message ?? "Save failed");
    onSaved(res.data);
  }

  const set = (key: string) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <form onSubmit={submit} className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2" style={style}>
      {FIELDS.map((f) => (
        <label key={f.key} className={`text-sm ${f.kind === "area" ? "sm:col-span-2" : ""}`}>
          {f.label}
          {f.kind === "area" ? (
            <textarea className={input} style={style} rows={2} value={form[f.key]} onChange={set(f.key)} />
          ) : f.kind === "select" ? (
            <select className={input} style={style} value={form[f.key]} onChange={set(f.key)}>
              {f.options!.map((o) => (
                <option key={o} value={o}>{o.replaceAll("_", " ")}</option>
              ))}
            </select>
          ) : (
            <input
              className={input}
              style={style}
              required={f.key === "name"}
              minLength={f.key === "name" ? 2 : undefined}
              value={form[f.key]}
              onChange={set(f.key)}
            />
          )}
        </label>
      ))}
      <label className="text-sm">
        Owner
        <select className={input} style={style} value={form.ownerUserId} onChange={set("ownerUserId")}>
          <option value="">Not assigned</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>{m.displayName}</option>
          ))}
        </select>
      </label>
      <div className="sm:col-span-2">
        {error && <p className="mb-2 text-sm text-red-300">{error}</p>}
        <button type="submit" disabled={saving} className="rounded-md border px-3 py-2 text-sm" style={style}>
          {saving ? "Saving…" : system ? "Save changes" : "Add AI system"}
        </button>
      </div>
    </form>
  );
}
