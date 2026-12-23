"use client";

import Link from "next/link";
import { lineStyle } from "@/components/RecordForm";
import { PageTitle, RecordTable } from "@/components/RecordTable";
import { useResource } from "@/lib/governance";

type Dashboard = {
  aiSystems: number; activeAssessments: number; openRisks: number; highOrCriticalRisks: number;
  risksByLevel: { level: string; count: number }[];
  totalControls: number; implementedControls: number; controlsAwaitingEvidence: number; draftPolicies: number;
  pendingApprovals: { recommendations: number; policiesUnderReview: number; evidenceToReview: number };
  recentActivity: { id: string; action: string; actor: string | null; createdAt: string }[] | null;
};

const BAR: Record<string, string> = { low: "#2dd4bf", medium: "#facc15", high: "#fb923c", critical: "#f87171" };
const readable = (action: string) => action.replace("governance.", "").replaceAll(/[._]/g, " ");

export default function GovernanceOverviewPage() {
  const { data, error } = useResource<Dashboard>("/dashboard");

  if (error) return <p className="text-sm text-red-300">{error}</p>;
  if (!data) return <p className="text-[color:var(--muted)]">Loading…</p>;

  const cards: [string, number, string][] = [
    ["AI systems", data.aiSystems, "systems"],
    ["Active assessments", data.activeAssessments, "agent"],
    ["Open risks", data.openRisks, "risks"],
    ["High or critical risks", data.highOrCriticalRisks, "risks"],
    ["Controls", data.totalControls, "controls"],
    ["Implemented controls", data.implementedControls, "controls"],
    ["Controls awaiting evidence", data.controlsAwaitingEvidence, "evidence"],
    ["Draft policies", data.draftPolicies, "policies"],
  ];
  const approvals: [string, number, string][] = [
    ["Agent recommendations", data.pendingApprovals.recommendations, "agent"],
    ["Policies under review", data.pendingApprovals.policiesUnderReview, "policies"],
    ["Evidence to review", data.pendingApprovals.evidenceToReview, "evidence"],
  ];
  const most = Math.max(1, ...data.risksByLevel.map((r) => r.count));

  return (
    <div className="space-y-6">
      <PageTitle title="Governance Overview" hint="Counts from your own records. They describe progress, not compliance." />
      {!data.aiSystems && (
        <p className="rounded-xl border p-4 text-sm" style={lineStyle}>
          Nothing to show yet. Start by <Link className="underline" href="/app/governance-builder/systems/">adding an AI system</Link>.
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map(([title, value, page]) => (
          <Link key={title} href={`/app/governance-builder/${page}/`} className="rounded-xl border p-4" style={lineStyle}>
            <div className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>{value}</div>
            <div className="mt-1 text-sm text-[color:var(--muted)]">{title}</div>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border p-4" style={lineStyle}>
          <h2 className="text-xl" style={{ fontFamily: "var(--font-display)" }}>Open risks by residual level</h2>
          {data.openRisks ? (
            <ul className="mt-3 space-y-2 text-sm">
              {data.risksByLevel.map((r) => (
                <li key={r.level} className="flex items-center gap-3">
                  <span className="w-16">{r.level}</span>
                  <span className="h-3 flex-1">
                    <span className="block h-3 rounded" style={{ width: `${(r.count / most) * 100}%`, background: BAR[r.level] }} />
                  </span>
                  <span className="w-6 text-right">{r.count}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-[color:var(--muted)]">No open risks recorded.</p>
          )}
        </section>
        <section className="rounded-xl border p-4" style={lineStyle}>
          <h2 className="text-xl" style={{ fontFamily: "var(--font-display)" }}>Pending approvals</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {approvals.map(([title, value, page]) => (
              <li key={title} className="flex justify-between">
                <Link className="underline" href={`/app/governance-builder/${page}/`}>{title}</Link>
                <span>{value}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {data.recentActivity && (
        <>
          <h2 className="text-xl" style={{ fontFamily: "var(--font-display)" }}>Recent activity</h2>
          <RecordTable
            items={data.recentActivity}
            error={null}
            empty="No governance activity yet."
            columns={[
              { head: "When", cell: (a: NonNullable<Dashboard["recentActivity"]>[number]) => new Date(a.createdAt).toLocaleString() },
              { head: "Who", cell: (a: NonNullable<Dashboard["recentActivity"]>[number]) => a.actor ?? "—" },
              { head: "Action", cell: (a: NonNullable<Dashboard["recentActivity"]>[number]) => readable(a.action) },
            ]}
          />
        </>
      )}
    </div>
  );
}
