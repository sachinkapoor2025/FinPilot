/** Agent 1, "AI Governance Architect": the deterministic part of the assessment. Pure functions only. */
import { missingInformation } from "./completeness.js";
import type { Framework } from "./framework-catalog.js";
import { POLICY_TEMPLATES } from "./policy-templates.js";
import { POLICY_TYPES, RISK_CATEGORIES } from "./register-schemas.js";
import { scoreRisk, type ScoringConfig } from "./risk-scoring.js";

type RiskCategory = (typeof RISK_CATEGORIES)[number];

export type AgentInput = {
  organisation: Record<string, unknown> | null;
  system: { id: string; name: string } & Record<string, unknown>;
  frameworks: Framework[];
  controls: Array<{
    id: string; code: string; name: string; status: string; aiSystemIds: string[];
    mappings: Array<{ frameworkId: string; ref: string }>;
  }>;
  risks: Array<{ code: string; category: string; description: string; likelihood: number; impact: number; controlEffectiveness: string }>;
  policyTypes: string[];
  scoring: ScoringConfig;
};

export type ProposedRisk = {
  category: RiskCategory; description: string; likelihood: number; impact: number;
  rationale: string; refs: string[]; basis: "rule" | "ai";
};

export type Recommendation = {
  kind: "risk" | "control" | "policy" | "information";
  title: string; detail: string; rationale: string; refs: string[];
  basis: "rule" | "ai"; payload: Record<string, unknown>;
};

const IMPACT: Record<string, number> = { low: 2, medium: 3, high: 4, critical: 5, unknown: 3 };
/** Likelihood is not known from the inventory, so proposals start at "possible". */
export const ASSUMED_LIKELIHOOD = 3;

export const impactOf = (system: Record<string, unknown>) => IMPACT[String(system.businessImpact)] ?? 3;

/** One unit per NIST-style category, or per requirement when a framework has no categories. */
export function requirementUnits(framework: Framework) {
  if (framework.categories.length) {
    return framework.categories.map((c) => ({ ref: c.ref, title: c.title }));
  }
  return framework.requirements.map((r) => ({ ref: r.ref, title: r.title ?? r.ref }));
}

export function gapAnalysis(input: AgentInput) {
  const applicable = input.controls.filter(
    (c) => c.status !== "not_applicable" && (!c.aiSystemIds.length || c.aiSystemIds.includes(input.system.id)),
  );
  return input.frameworks.flatMap((framework) =>
    requirementUnits(framework).map((unit) => {
      const mapped = applicable.filter((c) =>
        c.mappings.some(
          (m) => m.frameworkId === framework.id && (m.ref === unit.ref || m.ref.startsWith(`${unit.ref}.`)),
        ),
      );
      const status = !mapped.length
        ? "no_control"
        : mapped.every((c) => c.status === "implemented")
          ? "evidenced"
          : "control_not_evidenced";
      return { frameworkId: framework.id, ref: unit.ref, title: unit.title, status, controls: mapped.map((c) => c.code) };
    }),
  );
}

export function proposeRisks(input: AgentInput): ProposedRisk[] {
  const s = input.system;
  const list = (key: string) => (Array.isArray(s[key]) ? (s[key] as string[]) : []);
  const impact = impactOf(s);
  const rules: Array<[boolean, RiskCategory, string, string]> = [
    [["personal", "special_category"].includes(String(s.personalDataUsage)), "privacy",
      "Personal data processed by the system is exposed or used beyond its purpose.", "The inventory records personal data usage."],
    [s.personalDataUsage === "unknown", "data_governance",
      "Data is processed without knowing whether it includes personal data.", "Personal data usage is not recorded."],
    [!s.humanOversight, "human_oversight",
      "Output is acted on without effective human review.", "No human oversight arrangement is recorded."],
    [["high", "critical"].includes(String(s.businessImpact)), "bias",
      "Outcomes disadvantage some people or groups unfairly.", "Business impact is recorded as high or critical."],
    [Boolean(s.modelProvider) || s.deploymentType === "saas", "third_party",
      "A change, outage or failure at the AI supplier disrupts or degrades the system.", "The system depends on a model or service supplier."],
    [list("externalIntegrations").length > 0, "security",
      "An integration is abused to reach data or trigger unintended actions.", "External integrations are recorded."],
    [true, "reliability", "Incorrect output is trusted and causes a wrong decision.", "Applies to any AI system."],
    [!s.ownerUserId, "accountability", "Nobody is accountable for the system's behaviour.", "No owner is assigned."],
  ];
  const existing = new Set(input.risks.map((r) => r.category));
  return rules
    .filter(([applies, category]) => applies && !existing.has(category))
    .map(([, category, description, rationale]) => ({
      category, description, rationale, impact, likelihood: ASSUMED_LIKELIHOOD, refs: [], basis: "rule" as const,
    }));
}

export function scored<T extends { likelihood: number; impact: number; controlEffectiveness?: string }>(
  risk: T,
  scoring: ScoringConfig,
) {
  return { ...risk, ...scoreRisk({ ...risk, controlEffectiveness: risk.controlEffectiveness ?? "none" }, scoring) };
}

export type AiAdvice = {
  summary: string;
  assumptions: string[];
  additionalRisks: Array<{ category: RiskCategory; description: string; rationale: string; refs: string[] }>;
  advice: Array<{ ref: string; recommendation: string; rationale: string; evidence: string[] }>;
};

/** Builds the whole result. `ai` only adds text; it never changes gap status or scores. */
export function buildAssessment(input: AgentInput, ai: AiAdvice | null) {
  const gaps = gapAnalysis(input);
  const missingSystem = missingInformation(input.system);
  const missingOrg = input.organisation ? [] : ["Organisation profile"];
  const existingRisks = input.risks.map((r) => scored(r, input.scoring));
  const proposedRisks = [
    ...proposeRisks(input),
    ...(ai?.additionalRisks ?? []).map((r) => ({
      ...r, impact: impactOf(input.system), likelihood: ASSUMED_LIKELIHOOD, basis: "ai" as const,
    })),
  ].map((r) => scored(r, input.scoring)).sort((a, b) => b.inherent - a.inherent);

  const recommendations: Recommendation[] = [];
  for (const item of [...missingOrg, ...missingSystem]) {
    recommendations.push({
      kind: "information", title: `Record: ${item}`, detail: "Complete this fact and run the assessment again.",
      rationale: "The assessment cannot rely on information that is missing.", refs: [], basis: "rule", payload: {},
    });
  }
  for (const r of proposedRisks) {
    recommendations.push({
      kind: "risk", title: `Register ${r.category.replaceAll("_", " ")} risk`, detail: r.description,
      rationale: r.rationale, refs: r.refs, basis: r.basis,
      payload: { category: r.category, description: r.description, likelihood: r.likelihood, impact: r.impact },
    });
  }
  for (const type of POLICY_TYPES.filter((t) => !input.policyTypes.includes(t))) {
    recommendations.push({
      kind: "policy", title: `Draft ${POLICY_TEMPLATES[type].title}`, detail: POLICY_TEMPLATES[type].purpose,
      rationale: "No policy of this type exists.", refs: [], basis: "rule", payload: { type },
    });
  }
  for (const gap of gaps.filter((g) => g.status === "no_control")) {
    const framework = input.frameworks.find((f) => f.id === gap.frameworkId)!;
    const own = framework.recommendations.find((r) => r.refs.includes(gap.ref));
    const fromAi = ai?.advice.find((a) => a.ref === gap.ref);
    const name = own?.title ?? `Control for ${gap.ref}`;
    const description = fromAi?.recommendation ?? own?.text ?? gap.title;
    const evidenceRequirements = fromAi?.evidence.length
      ? fromAi.evidence
      : ["Approved procedure or configuration", "Record showing the control operated", "Review sign-off"];
    recommendations.push({
      kind: "control", title: name, detail: description,
      rationale: fromAi?.rationale ?? `No applicable control is mapped to ${gap.ref}.`,
      refs: [gap.ref], basis: fromAi ? "ai" : "rule",
      payload: { name, description, mappings: [{ frameworkId: gap.frameworkId, ref: gap.ref }], evidenceRequirements },
    });
  }

  const high = [...existingRisks, ...proposedRisks].filter((r) => ["high", "critical"].includes(r.residualLevel));
  const notEvidenced = gaps.filter((g) => g.status === "control_not_evidenced");
  const count = (kind: string) => recommendations.filter((r) => r.kind === kind).length;
  const roadmap = [
    { phase: "First 30 days", actions: [
      `Complete ${count("information")} missing fact(s)`,
      `Triage ${high.length} high or critical risk(s) and assign owners`,
      `Draft ${count("policy")} missing policy(ies)`,
    ] },
    { phase: "Days 31 to 90", actions: [
      `Define and start ${count("control")} missing control(s)`,
      `Collect evidence for ${notEvidenced.length} requirement(s) with controls not yet evidenced`,
    ] },
    { phase: "After 90 days", actions: ["Review accepted evidence and residual risk", "Re-run this assessment"] },
  ];

  const tally = (status: string) => gaps.filter((g) => g.status === status).length;
  const steps = [
    ["Organisation information", input.organisation ? "Used the recorded organisation profile." : "No organisation profile is recorded."],
    ["AI system information", `${missingSystem.length} fact(s) are missing.`],
    ["Frameworks and requirements", `${input.frameworks.map((f) => `${f.name} ${f.version}`).join("; ")}.`],
    ["Gap analysis", `${tally("no_control")} without a control, ${tally("control_not_evidenced")} not evidenced, ${tally("evidenced")} evidenced.`],
    ["Risk assessment", `${existingRisks.length} registered and ${proposedRisks.length} proposed risk(s), scored by fixed rules.`],
    ["Policies", `${count("policy")} policy type(s) are missing.`],
    ["Control requirements", `${count("control")} control(s) proposed.`],
    ["Implementation recommendations", ai ? "Rule-based recommendations, with AI text where marked." : "Rule-based recommendations only."],
    ["Evidence requirements", "Listed on each proposed control. No evidence is assumed to exist."],
    ["Roadmap", "Ordered by missing facts and risk first, then controls and evidence."],
  ].map(([name, reasoning], i) => ({ step: i + 1, name, reasoning }));

  return {
    result: {
      agent: "AI Governance Architect",
      summary: ai?.summary ?? null,
      disclaimer: "Draft for human review. This is not a compliance or certification determination.",
      information: {
        verified: gaps.filter((g) => g.status === "evidenced").map((g) => `${g.ref}: accepted evidence for ${g.controls.join(", ")}`),
        userProvided: Object.entries({ ...input.organisation, ...input.system })
          .filter(([key, v]) => !["id", "tenantId", "createdAt", "updatedAt", "createdByUserId", "missingInformation", "ownerUserId", "useCaseId"].includes(key)
            && v !== null && v !== "" && v !== "unknown" && !(Array.isArray(v) && !v.length))
          .map(([key, v]) => `${key}: ${Array.isArray(v) ? v.join(", ") : String(v)}`),
        assumptions: [
          `Proposed risks assume likelihood ${ASSUMED_LIKELIHOOD} of 5 until someone assesses it.`,
          "Every adopted framework is treated as applicable to this system.",
          ...(ai?.assumptions ?? []).map((a) => `AI-generated: ${a}`),
        ],
        missing: [...missingOrg, ...missingSystem],
      },
      steps,
      gaps,
      existingRisks,
      proposedRisks,
      roadmap,
    },
    recommendations,
  };
}
