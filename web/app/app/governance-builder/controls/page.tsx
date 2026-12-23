"use client";

import { useState } from "react";
import { RecordForm, buttonClass, lineStyle, options, type FieldSpec } from "@/components/RecordForm";
import { PageTitle, RecordTable } from "@/components/RecordTable";
import { send, useResource } from "@/lib/governance";

type Control = {
  id: string; code: string; name: string; status: string; nextReviewOn: string | null;
  mappings: { frameworkId: string; ref: string }[];
};
type Framework = { id: string; name: string; version: string; adoption: unknown };
type Named = { id: string; name?: string; displayName?: string };

export default function ControlsPage() {
  const controls = useResource<{ items: Control[] }>("/controls");
  const frameworks = useResource<{ items: Framework[] }>("/frameworks");
  const systems = useResource<{ items: Named[] }>("/ai-systems?limit=100");
  const members = useResource<{ items: Named[] }>("/members");
  const [editing, setEditing] = useState<Control | "new" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const adopted = (frameworks.data?.items ?? []).filter((f) => f.adoption);

  const fields: FieldSpec[] = [
    { name: "name", label: "Control name", required: true },
    { name: "status", label: "Status", kind: "select", options: options(["not_started", "in_progress", "implemented", "needs_improvement", "not_applicable"]) },
    { name: "description", label: "Description", kind: "area" },
    { name: "objective", label: "Objective", kind: "area" },
    { name: "aiSystemIds", label: "Applicable AI systems", kind: "multi", options: (systems.data?.items ?? []).map((s) => ({ value: s.id, label: s.name! })) },
    { name: "ownerUserId", label: "Owner", kind: "select", options: [{ value: "", label: "Not assigned" }, ...(members.data?.items ?? []).map((m) => ({ value: m.id, label: m.displayName! }))] },
    { name: "evidenceRequirements", label: "Evidence requirements (one per line)", kind: "lines" },
    { name: "testingProcedure", label: "Testing procedure", kind: "area" },
    { name: "lastReviewedOn", label: "Last reviewed", kind: "date" },
    { name: "nextReviewOn", label: "Next review", kind: "date" },
  ];

  async function propose(frameworkId: string) {
    const error = await send("/controls/propose", "POST", { frameworkId });
    setMessage(error ?? "Proposed controls added as not started.");
    controls.reload();
  }

  return (
    <div className="space-y-6">
      <PageTitle title="Controls" hint="A control can be marked implemented only when it has accepted evidence. This does not certify compliance." />
      <div className="flex flex-wrap gap-3">
        <button type="button" className={buttonClass} style={lineStyle} onClick={() => setEditing(editing ? null : "new")}>
          {editing ? "Close" : "Add control"}
        </button>
        {adopted.map((f) => (
          <button key={f.id} type="button" className={buttonClass} style={lineStyle} onClick={() => propose(f.id)}>
            Propose from {f.name} {f.version}
          </button>
        ))}
      </div>
      {!adopted.length && <p className="text-sm text-[color:var(--muted)]">Adopt a framework to get proposed controls.</p>}
      {message && <p className="text-sm text-teal-200">{message}</p>}
      {editing && (
        <RecordForm
          key={editing === "new" ? "new" : editing.id}
          fields={fields}
          initial={editing === "new" ? undefined : editing}
          submitLabel={editing === "new" ? "Add control" : `Save ${editing.code}`}
          onSubmit={async (values) => {
            const error = await send(editing === "new" ? "/controls" : `/controls/${editing.id}`, editing === "new" ? "POST" : "PATCH", values);
            if (!error) {
              setEditing(null);
              controls.reload();
            }
            return error;
          }}
        />
      )}
      <RecordTable
        items={controls.data?.items ?? null}
        error={controls.error}
        empty="No controls yet."
        columns={[
          { head: "Control", cell: (c: Control) => <button type="button" className="underline" onClick={() => setEditing(c)}>{c.code}</button> },
          { head: "Name", cell: (c: Control) => c.name },
          { head: "Status", cell: (c: Control) => c.status.replaceAll("_", " ") },
          { head: "Mapped to", cell: (c: Control) => c.mappings.map((m) => m.ref).join(", ") || "—" },
          { head: "Next review", cell: (c: Control) => c.nextReviewOn ?? "—" },
        ]}
      />
    </div>
  );
}
