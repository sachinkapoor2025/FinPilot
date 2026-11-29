import { listProblems, getProblem } from "./problem-library.js";

export const AML_DISCLAIMER =
  "AI output is a suggestion only. Hypotheses are not confirmed facts. FinPilot never auto-files a SAR or makes a regulatory filing — a human must review and approve.";

export type AssistResult = {
  narrativeDraft: string;
  hypotheses: Array<{
    text: string;
    confidence: string;
    source: "ai";
  }>;
  recommendedChecks: string[];
  playbookProblems: Array<{
    id: string;
    name: string;
    severity: string;
    maturity: string;
  }>;
  citations: Array<{ label: string; ref: string }>;
  disclaimer: string;
  modelProvider: string;
  modelId: string;
  steps: Array<{ name: string; detail?: string; at: string }>;
};

function nowIso() {
  return new Date().toISOString();
}

export function runAmlInvestigationAssist(input: {
  title: string;
  summary?: string | null;
  customerRef?: string | null;
  alertSource?: string | null;
  severity: string;
  facts: Record<string, unknown>;
  signals: string[];
  evidence: Array<{ label: string; content?: string | null; citation?: string | null }>;
}): AssistResult {
  const steps: AssistResult["steps"] = [
    {
      name: "load_case_context",
      detail: "Loaded case facts, signals, and evidence under tenant ACL",
      at: nowIso(),
    },
  ];

  const playbook = listProblems({
    category: "AML",
    page: 1,
    pageSize: 5,
  });
  steps.push({
    name: "match_playbooks",
    detail: `Matched ${playbook.items.length} AML problem-library playbooks (research maturity)`,
    at: nowIso(),
  });

  const evidenceLines = input.evidence
    .slice(0, 12)
    .map(
      (e, i) =>
        `- E${i + 1}: ${e.label}${e.citation ? ` [${e.citation}]` : ""}${e.content ? ` — ${e.content.slice(0, 240)}` : ""}`,
    );
  const signalLines = (input.signals.length ? input.signals : ["(no signals recorded)"]).map(
    (s) => `- ${s}`,
  );
  const factLines = Object.entries(input.facts || {}).map(
    ([k, v]) => `- ${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`,
  );

  const hypotheses = [
    {
      text: "Alert may reflect unusual transaction patterning relative to expected customer behaviour — requires human verification against KYC profile.",
      confidence: "low",
      source: "ai" as const,
    },
    {
      text: "Further screening against sanctions/PEP and adverse media may be warranted before disposition — AI does not perform live screening in this release.",
      confidence: "medium",
      source: "ai" as const,
    },
    {
      text: "If unexplained fund flows persist after evidence review, escalate for dual-control SAR consideration (human filing only).",
      confidence: "low",
      source: "ai" as const,
    },
  ];

  const recommendedChecks = [
    "Verify customer KYC refresh date and risk rating against source system",
    "Reconcile alert triggers with transaction list (amounts, corridors, counterparties)",
    "Confirm whether screening hits are true positives or false positives",
    "Document analyst conclusion separately from AI hypotheses",
    "If SAR recommended: request human approval — do not file automatically",
  ];

  const narrativeDraft = [
    "### AML investigation narrative draft (AI-assisted)",
    "",
    `**Case:** ${input.title}`,
    input.customerRef ? `**Customer ref:** ${input.customerRef}` : null,
    input.alertSource ? `**Alert source:** ${input.alertSource}` : null,
    `**Severity:** ${input.severity}`,
    "",
    "#### Facts (as recorded)",
    input.summary ? input.summary : "(No summary provided)",
    ...(factLines.length ? ["", ...factLines] : []),
    "",
    "#### Signals",
    ...signalLines,
    "",
    "#### Evidence cited",
    ...(evidenceLines.length ? evidenceLines : ["- (No evidence attached yet)"]),
    "",
    "#### AI hypotheses (not confirmed)",
    ...hypotheses.map((h, i) => `${i + 1}. [${h.confidence}] ${h.text}`),
    "",
    "#### Recommended next checks",
    ...recommendedChecks.map((c, i) => `${i + 1}. ${c}`),
    "",
    "#### Playbooks referenced (research library)",
    ...playbook.items.map(
      (p) => `- ${p.id} — ${p.name} (maturity: ${p.maturity}; not live detection)`,
    ),
    "",
    `_${AML_DISCLAIMER}_`,
  ]
    .filter((line) => line !== null)
    .join("\n");

  steps.push({
    name: "compose_narrative",
    detail: "Composed structured draft with explicit hypothesis labelling",
    at: nowIso(),
  });
  steps.push({
    name: "governance_gate",
    detail: "Blocked auto-SAR; output marked suggestion-only",
    at: nowIso(),
  });

  const citations = [
    ...input.evidence
      .filter((e) => e.citation || e.label)
      .slice(0, 10)
      .map((e) => ({
        label: e.label,
        ref: e.citation || e.label,
      })),
    ...playbook.items.map((p) => ({
      label: p.name,
      ref: p.id,
    })),
  ];

  return {
    narrativeDraft,
    hypotheses,
    recommendedChecks,
    playbookProblems: playbook.items.map((p) => ({
      id: p.id,
      name: p.name,
      severity: p.severity,
      maturity: p.maturity,
    })),
    citations,
    disclaimer: AML_DISCLAIMER,
    modelProvider: "playbook",
    modelId: "finpilot-aml-playbook-v1",
    steps,
  };
}

export function enrichWithProblemDetail(problemId: string) {
  return getProblem(problemId);
}
