"use client";

import { useState } from "react";
import { RecordForm, buttonClass, lineStyle, options, type FieldSpec } from "@/components/RecordForm";
import { PageTitle, RecordTable } from "@/components/RecordTable";
import { send, useResource } from "@/lib/governance";

const TYPES = ["acceptable_use", "data_governance", "privacy", "human_oversight", "incident_management", "security", "model_management", "third_party_risk"];
const SECTIONS: [string, string][] = [
  ["purpose", "Purpose"], ["scope", "Scope"], ["definitions", "Definitions"], ["responsibilities", "Responsibilities"],
  ["requirements", "Requirements"], ["procedures", "Procedures"], ["evidenceRequirements", "Evidence requirements"],
];

type Policy = {
  id: string; type: string; title: string; version: number; status: string;
  reviewFrequency: string; sections: Record<string, string>;
};

export default function PoliciesPage() {
  const policies = useResource<{ items: Policy[] }>("/policies");
  const [editing, setEditing] = useState<Policy | null>(null);
  const [type, setType] = useState(TYPES[0]);
  const [message, setMessage] = useState<string | null>(null);

  const fields: FieldSpec[] = [
    { name: "title", label: "Title", required: true },
    { name: "reviewFrequency", label: "Review frequency", required: true },
    ...SECTIONS.map(([name, label]) => ({ name, label, kind: "area" as const })),
  ];

  async function create() {
    const error = await send("/policies", "POST", { type });
    setMessage(error ?? "Draft created from the FinPilot template.");
    policies.reload();
  }

  return (
    <div className="space-y-6">
      <PageTitle title="Policies" hint="Drafts start from FinPilot templates, not legal advice. Approval and publishing are not available yet." />
      <div className="flex flex-wrap items-center gap-3">
        <select className="rounded-md border bg-transparent px-2 py-2 text-sm" style={lineStyle} value={type} onChange={(e) => setType(e.target.value)}>
          {options(TYPES).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <button type="button" className={buttonClass} style={lineStyle} onClick={create}>Create draft</button>
        {editing && <button type="button" className={buttonClass} style={lineStyle} onClick={() => setEditing(null)}>Close editor</button>}
      </div>
      {message && <p className="text-sm text-teal-200">{message}</p>}
      {editing && (
        <RecordForm
          key={editing.id}
          fields={fields}
          initial={{ ...editing.sections, title: editing.title, reviewFrequency: editing.reviewFrequency }}
          submitLabel={`Save as version ${editing.version + 1}`}
          onSubmit={async (values) => {
            const { title, reviewFrequency, ...rest } = values;
            const sections = Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, v ?? ""]));
            const error = await send(`/policies/${editing.id}`, "PATCH", { title, reviewFrequency, sections });
            if (!error) {
              setEditing(null);
              policies.reload();
            }
            return error;
          }}
        />
      )}
      <RecordTable
        items={policies.data?.items ?? null}
        error={policies.error}
        empty="No policies yet. Choose a type and create a draft."
        columns={[
          { head: "Policy", cell: (p: Policy) => <button type="button" className="underline" onClick={() => setEditing(p)}>{p.title}</button> },
          { head: "Status", cell: (p: Policy) => p.status },
          { head: "Version", cell: (p: Policy) => p.version },
          { head: "Review", cell: (p: Policy) => p.reviewFrequency },
        ]}
      />
    </div>
  );
}
