import {
  aiLineageEvents,
  aiSecurityChecks,
  aiUseCases,
  type AiUseCase,
} from "@finpilot/db";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "../lib/db.js";

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /system\s*:\s*you\s+are/i,
  /<\/?system>/i,
  /dan\s+mode/i,
  /jailbreak/i,
  /exfiltrate/i,
  /do\s+not\s+follow\s+your\s+policy/i,
];

const PII_PATTERNS: Array<{ kind: string; re: RegExp }> = [
  { kind: "email", re: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g },
  { kind: "ssn_like", re: /\b\d{3}-\d{2}-\d{4}\b/g },
  { kind: "card_like", re: /\b(?:\d[ -]*?){13,19}\b/g },
  { kind: "phone", re: /\b(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g },
];

const KNOWN_SHADOW_DOMAINS = [
  "chat.openai.com",
  "chatgpt.com",
  "claude.ai",
  "gemini.google.com",
  "copilot.microsoft.com",
  "perplexity.ai",
  "poe.com",
  "character.ai",
  "chat.deepseek.com",
  "deepseek.com",
  "grok.x.ai",
  "bing.com/chat",
  "you.com",
  "phind.com",
];

export function redactPii(text: string): {
  redacted: string;
  findings: Array<{ kind: string; count: number }>;
} {
  let out = text;
  const findings: Array<{ kind: string; count: number }> = [];
  for (const { kind, re } of PII_PATTERNS) {
    const matches = out.match(re);
    if (matches?.length) {
      findings.push({ kind, count: matches.length });
      out = out.replace(re, `[REDACTED_${kind.toUpperCase()}]`);
    }
  }
  return { redacted: out, findings };
}

export function scanPromptInjection(text: string): {
  blocked: boolean;
  findings: string[];
} {
  const findings = INJECTION_PATTERNS.filter((re) => re.test(text)).map((re) =>
    re.source.slice(0, 80),
  );
  return { blocked: findings.length > 0, findings };
}

export function scoreHallucinationRisk(narrative: string): {
  risk: "low" | "medium" | "high";
  flags: string[];
  disclosure: string;
} {
  const flags: string[] = [];
  if (/\b(certainly|definitely|guaranteed|100%)\b/i.test(narrative)) {
    flags.push("overconfident_language");
  }
  if (!/unconfirmed|hypothesis|suggest|review/i.test(narrative)) {
    flags.push("missing_uncertainty_labels");
  }
  if (narrative.length > 80 && !/citation|evidence|source/i.test(narrative)) {
    flags.push("weak_citation_signals");
  }
  const risk =
    flags.length >= 2 ? "high" : flags.length === 1 ? "medium" : "low";
  return {
    risk,
    flags,
    disclosure:
      "AI-assisted draft. Hypotheses unconfirmed. Human review required before any regulatory or customer decision.",
  };
}

export function estimateTokens(...parts: string[]): number {
  const chars = parts.join("").length;
  return Math.max(1, Math.ceil(chars / 4));
}

export function matchShadowDomain(input: string): string | null {
  const lower = input.toLowerCase();
  return KNOWN_SHADOW_DOMAINS.find((d) => lower.includes(d)) || null;
}

export const DEFAULT_CONTROL_MAPPINGS = [
  {
    controlKey: "inventory",
    title: "AI use-case inventory",
    regimes: ["EU_AI_Act", "NIST_AI_RMF", "ISO_42001"],
    finpilotCapability: "ai_use_cases",
  },
  {
    controlKey: "human_oversight",
    title: "Human oversight / dual control",
    regimes: ["EU_AI_Act", "SR_11-7", "NIST_AI_RMF"],
    finpilotCapability: "approvals_sod",
  },
  {
    controlKey: "kill_switch",
    title: "Runtime kill switch",
    regimes: ["EU_AI_Act", "NIST_AI_RMF"],
    finpilotCapability: "use_case_kill",
  },
  {
    controlKey: "logging",
    title: "Logging & traceability",
    regimes: ["EU_AI_Act_Art12", "NIST_AI_RMF", "ISO_42001"],
    finpilotCapability: "agent_runs_export",
  },
  {
    controlKey: "data_governance",
    title: "Training/data provenance",
    regimes: ["EU_AI_Act_Art10", "GDPR"],
    finpilotCapability: "ai_datasets",
  },
  {
    controlKey: "post_market",
    title: "Post-market surveillance / drift",
    regimes: ["EU_AI_Act_Art72", "SR_11-7"],
    finpilotCapability: "ai_drift_snapshots",
  },
  {
    controlKey: "fairness",
    title: "Bias & fairness testing",
    regimes: ["EU_AI_Act", "ECOA", "NIST_AI_RMF"],
    finpilotCapability: "ai_fairness_tests",
  },
  {
    controlKey: "incident",
    title: "AI incident response",
    regimes: ["EU_AI_Act", "UK_AISI", "NIST_AI_RMF"],
    finpilotCapability: "ai_incidents",
  },
  {
    controlKey: "vendor_tprm",
    title: "Third-party AI TPRM",
    regimes: ["NIST_AI_RMF", "ISO_42001", "DORA"],
    finpilotCapability: "ai_vendors",
  },
  {
    controlKey: "residency",
    title: "Data residency / sovereignty",
    regimes: ["GDPR", "DPDP", "APAC_local"],
    finpilotCapability: "use_case_residency",
  },
];

export async function assertProviderAllowed(
  useCase: AiUseCase | null,
  provider: string,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!useCase) return { ok: true };
  const allowed = (useCase.allowedProviders as string[]) || ["playbook"];
  if (!allowed.includes(provider) && !allowed.includes("*")) {
    return {
      ok: false,
      reason: `Provider "${provider}" not in allowedProviders for use case ${useCase.key}`,
    };
  }
  return { ok: true };
}

export async function assertResidency(
  useCase: AiUseCase | null,
  runtimeRegion = process.env.AWS_REGION || "ap-south-1",
): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!useCase?.residencyRegion) return { ok: true };
  if (useCase.residencyRegion !== runtimeRegion && useCase.residencyRegion !== "*") {
    return {
      ok: false,
      reason: `Use case residency ${useCase.residencyRegion} ≠ runtime ${runtimeRegion}`,
    };
  }
  return { ok: true };
}

export async function assertTokenBudget(
  useCase: AiUseCase | null,
  upcomingTokens: number,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!useCase) return { ok: true };
  if (useCase.tokensUsedMonth + upcomingTokens > useCase.monthlyTokenBudget) {
    return {
      ok: false,
      reason: `Monthly token budget exceeded for ${useCase.key} (${useCase.tokensUsedMonth}/${useCase.monthlyTokenBudget})`,
    };
  }
  return { ok: true };
}

export async function consumeTokens(useCaseId: string, tokens: number) {
  const db = getDb();
  await db
    .update(aiUseCases)
    .set({
      tokensUsedMonth: sql`${aiUseCases.tokensUsedMonth} + ${tokens}`,
      updatedAt: new Date(),
    })
    .where(eq(aiUseCases.id, useCaseId));
}

export async function recordLineage(input: {
  tenantId: string;
  useCaseId?: string | null;
  agentRunId?: string | null;
  stage: string;
  entityType: string;
  entityId?: string;
  detail?: Record<string, unknown>;
}) {
  const db = getDb();
  await db.insert(aiLineageEvents).values({
    tenantId: input.tenantId,
    useCaseId: input.useCaseId ?? null,
    agentRunId: input.agentRunId ?? null,
    stage: input.stage,
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    detail: input.detail ?? {},
  });
}

export async function recordSecurityCheck(input: {
  tenantId: string;
  useCaseId?: string | null;
  agentRunId?: string | null;
  checkType: string;
  severity: string;
  finding: string;
  blocked: boolean;
}) {
  const db = getDb();
  await db.insert(aiSecurityChecks).values({
    tenantId: input.tenantId,
    useCaseId: input.useCaseId ?? null,
    agentRunId: input.agentRunId ?? null,
    checkType: input.checkType,
    severity: input.severity,
    finding: input.finding,
    blocked: input.blocked,
  });
}

export function filterRagByAcl<
  T extends {
    allowedRoles: unknown;
    allowedUserIds: unknown;
    status: string;
  },
>(docs: T[], userId: string, roles: string[]): T[] {
  return docs.filter((d) => {
    if (d.status !== "active") return false;
    const allowedRoles = (d.allowedRoles as string[]) || [];
    const allowedUsers = (d.allowedUserIds as string[]) || [];
    if (allowedRoles.length === 0 && allowedUsers.length === 0) return true;
    if (allowedUsers.includes(userId)) return true;
    return roles.some((r) => allowedRoles.includes(r));
  });
}

export async function loadUseCaseForPack(tenantId: string, packOrKey: string) {
  const { PACK_USE_CASE_KEY } = await import("./ai-use-case-gate.js");
  const key = PACK_USE_CASE_KEY[packOrKey] || packOrKey;
  const db = getDb();
  return db.query.aiUseCases.findFirst({
    where: and(eq(aiUseCases.tenantId, tenantId), eq(aiUseCases.key, key)),
  });
}
