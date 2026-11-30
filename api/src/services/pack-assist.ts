import { listProblems } from "./problem-library.js";

export type PackAssistResult = {
  narrativeDraft: string;
  hypotheses: Array<{ text: string; confidence: string; source: "ai" }>;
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

const PACK_META: Record<
  string,
  { category: string; modelId: string; disclaimer: string; decisionLabel: string }
> = {
  aml_kyc: {
    category: "AML",
    modelId: "finpilot-aml-playbook-v1",
    decisionLabel: "SAR / filing",
    disclaimer:
      "AI output is a suggestion only. FinPilot never auto-files a SAR — a human must review and approve.",
  },
  credit: {
    category: "CREDIT",
    modelId: "finpilot-credit-playbook-v1",
    decisionLabel: "credit decision",
    disclaimer:
      "AI output is a suggestion only. FinPilot never approves or denies credit — a human underwriter must decide.",
  },
  claims: {
    category: "INSURANCE",
    modelId: "finpilot-claims-playbook-v1",
    decisionLabel: "claims settlement",
    disclaimer:
      "AI output is a suggestion only. FinPilot never settles or denies a claim — a human adjuster must decide.",
  },
};

export function runPackAssist(
  pack: string,
  input: {
    title: string;
    summary?: string | null;
    customerRef?: string | null;
    alertSource?: string | null;
    severity: string;
    facts: Record<string, unknown>;
    signals: string[];
    evidence: Array<{ label: string; content?: string | null; citation?: string | null }>;
  },
): PackAssistResult {
  const meta = PACK_META[pack] || PACK_META.credit;
  const at = () => new Date().toISOString();
  const steps: PackAssistResult["steps"] = [
    { name: "load_case_context", detail: `Loaded ${pack} case context`, at: at() },
  ];

  const q =
    pack === "claims" ? "claim" : pack === "credit" ? "credit" : "aml";
  const matched = listProblems({ q, page: 1, pageSize: 5 });
  void meta.category;

  steps.push({
    name: "match_playbooks",
    detail: `Matched ${matched.items.length} problem-library playbooks`,
    at: at(),
  });

  const evidenceLines = input.evidence.slice(0, 12).map(
    (e, i) =>
      `- E${i + 1}: ${e.label}${e.citation ? ` [${e.citation}]` : ""}${e.content ? ` — ${e.content.slice(0, 240)}` : ""}`,
  );
  const signalLines = (input.signals.length ? input.signals : ["(no signals)"]).map(
    (s) => `- ${s}`,
  );

  const hypotheses = [
    {
      text: `Case may require additional corroborating evidence before any ${meta.decisionLabel} — AI does not bind the institution.`,
      confidence: "low",
      source: "ai" as const,
    },
    {
      text: "Policy, KYC/profile, and source-system records should be checked by a human owner before disposition.",
      confidence: "medium",
      source: "ai" as const,
    },
  ];

  steps.push({ name: "draft_narrative", at: at() });

  const narrativeDraft = [
    `# ${input.title}`,
    "",
    `Pack: ${pack} · Severity: ${input.severity}`,
    input.customerRef ? `Subject ref: ${input.customerRef}` : null,
    input.alertSource ? `Source: ${input.alertSource}` : null,
    "",
    "## Summary",
    input.summary || "(no summary provided)",
    "",
    "## Signals",
    ...signalLines,
    "",
    "## Evidence reviewed",
    ...(evidenceLines.length ? evidenceLines : ["- (none yet)"]),
    "",
    "## AI hypotheses (unconfirmed)",
    ...hypotheses.map((h) => `- (${h.confidence}) ${h.text}`),
    "",
    `## Recommended human checks before any ${meta.decisionLabel}`,
    "- Validate source-system facts against originals",
    "- Confirm dual-control / maker-checker where policy requires",
    "- Document rationale in narrative; do not treat AI text as decision",
    "",
    meta.disclaimer,
  ]
    .filter((x) => x !== null)
    .join("\n");

  return {
    narrativeDraft,
    hypotheses,
    recommendedChecks: [
      "Validate source data",
      "Apply dual-control if required",
      `Human owner must own any ${meta.decisionLabel}`,
    ],
    playbookProblems: matched.items.map((p) => ({
      id: p.id,
      name: p.name,
      severity: p.severity,
      maturity: p.maturity,
    })),
    citations: matched.items.map((p) => ({
      label: p.name,
      ref: p.id,
    })),
    disclaimer: meta.disclaimer,
    modelProvider: "playbook",
    modelId: meta.modelId,
    steps,
  };
}

export function packDisclaimer(pack: string) {
  return (PACK_META[pack] || PACK_META.credit).disclaimer;
}
