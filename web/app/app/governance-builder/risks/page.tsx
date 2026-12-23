"use client";

import { useState } from "react";
import { RecordForm, buttonClass, lineStyle, options, type FieldSpec } from "@/components/RecordForm";
import { PageTitle, RecordTable } from "@/components/RecordTable";
import { send, useResource } from "@/lib/governance";

type Risk = {
  id: string; code: string; aiSystemId: string; category: string; description: string; status: string;
  inherent: number; inherentLevel: string; residual: number; residualLevel: string; effectivenessSupported: boolean;
};
type Named = { id: string; name?: string; code?: string; displayName?: string };

const SCORING_LABELS: Record<string, string> = {
  mediumFrom: "Medium from score", highFrom: "High from score", criticalFrom: "Critical from score",
  weakReductionPct: "Weak controls reduce by %", partialReductionPct: "Partial controls reduce by %",
  strongReductionPct: "Strong controls reduce by %",
};

export default function RisksPage() {
  const risks = useResource<{ items: Risk[] }>("/risks");
  const systems = useResource<{ items: Named[] }>("/ai-systems?limit=100");
  const controls = useResource<{ items: Named[] }>("/controls");
  const members = useResource<{ items: Named[] }>("/members");
  const scoring = useResource<Record<string, number>>("/risk-scoring");
  const [editing, setEditing] = useState<Risk | "new" | null>(null);
  const [showRules, setShowRules] = useState(false);
  const systemName = (id: string) => systems.data?.items.find((s) => s.id === id)?.name ?? "—";

  const five = options(["1", "2", "3", "4", "5"]);
  const fields: FieldSpec[] = [
    { name: "aiSystemId", label: "AI system", kind: "select", required: true, options: (systems.data?.items ?? []).map((s) => ({ value: s.id, label: s.name! })) },
    { name: "category", label: "Category", kind: "select", options: options(["privacy", "security", "bias", "transparency", "human_oversight", "reliability", "accountability", "third_party", "data_governance", "operational"]) },
    { name: "description", label: "Description", kind: "area", required: true },
    { name: "likelihood", label: "Likelihood (1 rare – 5 almost certain)", kind: "select", options: five },
    { name: "impact", label: "Impact (1 minor – 5 severe)", kind: "select", options: five },
    { name: "controlEffectiveness", label: "Control effectiveness (your judgement)", kind: "select", options: options(["none", "weak", "partial", "strong"]) },
    { name: "status", label: "Status", kind: "select", options: options(["open", "mitigating", "accepted", "closed"]) },
    { name: "existingControls", label: "Existing controls", kind: "area" },
    { name: "controlIds", label: "Linked controls", kind: "multi", options: (controls.data?.items ?? []).map((c) => ({ value: c.id, label: `${c.code} ${c.name}` })) },
    { name: "mitigation", label: "Mitigation plan", kind: "area" },
    { name: "ownerUserId", label: "Owner", kind: "select", options: [{ value: "", label: "Not assigned" }, ...(members.data?.items ?? []).map((m) => ({ value: m.id, label: m.displayName! }))] },
  ];

  return (
    <div className="space-y-6">
      <PageTitle title="Risk Assessments" hint="Scores are calculated by fixed rules: likelihood × impact, reduced by control effectiveness. No AI assigns them." />
      <div className="flex flex-wrap gap-3">
        <button type="button" className={buttonClass} style={lineStyle} onClick={() => setEditing(editing ? null : "new")}>
          {editing ? "Close" : "Add risk"}
        </button>
        <button type="button" className={buttonClass} style={lineStyle} onClick={() => setShowRules((v) => !v)}>
          {showRules ? "Hide scoring rules" : "Scoring rules"}
        </button>
      </div>
      {showRules && scoring.data && (
        <RecordForm
          fields={Object.entries(SCORING_LABELS).map(([name, label]) => ({ name, label, kind: "number" as const, required: true }))}
          initial={scoring.data}
          submitLabel="Save scoring rules"
          onSubmit={async (values) => {
            const error = await send("/risk-scoring", "PATCH", values);
            if (!error) {
              setShowRules(false);
              risks.reload();
              scoring.reload();
            }
            return error;
          }}
        />
      )}
      {editing && systems.data && (systems.data.items.length === 0 ? (
        <p className="text-sm">Add an AI system to the inventory first.</p>
      ) : (
        <RecordForm
          key={editing === "new" ? "new" : editing.id}
          fields={fields}
          initial={editing === "new" ? { likelihood: 3, impact: 3, aiSystemId: systems.data.items[0].id } : editing}
          submitLabel={editing === "new" ? "Add risk" : `Save ${editing.code}`}
          onSubmit={async (values) => {
            const body = { ...values, likelihood: Number(values.likelihood), impact: Number(values.impact) };
            const error = await send(editing === "new" ? "/risks" : `/risks/${editing.id}`, editing === "new" ? "POST" : "PATCH", body);
            if (!error) {
              setEditing(null);
              risks.reload();
            }
            return error;
          }}
        />
      ))}
      <RecordTable
        items={risks.data?.items ?? null}
        error={risks.error}
        empty="No risks recorded yet."
        columns={[
          { head: "Risk", cell: (r: Risk) => <button type="button" className="underline" onClick={() => setEditing(r)}>{r.code}</button> },
          { head: "System", cell: (r: Risk) => systemName(r.aiSystemId) },
          { head: "Category", cell: (r: Risk) => r.category.replaceAll("_", " ") },
          { head: "Description", cell: (r: Risk) => r.description },
          { head: "Inherent", cell: (r: Risk) => `${r.inherent} ${r.inherentLevel}` },
          { head: "Residual", cell: (r: Risk) => (
            <>
              {r.residual} {r.residualLevel}
              {!r.effectivenessSupported && <div className="text-xs text-amber-300">not backed by an evidenced control</div>}
            </>
          ) },
          { head: "Status", cell: (r: Risk) => r.status },
        ]}
      />
    </div>
  );
}
