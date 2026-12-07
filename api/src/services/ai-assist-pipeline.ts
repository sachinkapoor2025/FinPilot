import type { AiUseCase } from "@finpilot/db";
import {
  assertProviderAllowed,
  assertResidency,
  assertTokenBudget,
  consumeTokens,
  estimateTokens,
  recordLineage,
  recordSecurityCheck,
  redactPii,
  scanPromptInjection,
  scoreHallucinationRisk,
} from "./ai-gov-controls.js";
import {
  gateAssistUseCase,
  governanceStamp,
  type UseCaseGateResult,
} from "./ai-use-case-gate.js";

export type AssistPipelineOk = {
  ok: true;
  gate: UseCaseGateResult;
  useCase: AiUseCase | null;
  evidenceSummary: string;
  piiFindings: Array<{ kind: string; count: number }>;
  injectionFindings: string[];
  estimatedTokens: number;
};

export type AssistPipelineFail = {
  ok: false;
  code: string;
  reason: string;
};

/**
 * Full pre-assist control plane: use-case gate, residency, provider allowlist,
 * injection block, PII redaction, token budget.
 */
export async function prepareAssistPipeline(input: {
  tenantId: string;
  packOrKey: string;
  title: string;
  evidenceTexts: string[];
  preferredProvider?: string;
}): Promise<AssistPipelineOk | AssistPipelineFail> {
  const gate = await gateAssistUseCase(input.tenantId, input.packOrKey);
  if (!gate.allowed) {
    return { ok: false, code: gate.code, reason: gate.reason };
  }

  const useCase = gate.useCase;
  const residency = await assertResidency(useCase);
  if (!residency.ok) {
    return { ok: false, code: "residency_violation", reason: residency.reason };
  }

  const joined = [input.title, ...input.evidenceTexts].join("\n");
  const injection = scanPromptInjection(joined);
  if (injection.blocked) {
    await recordSecurityCheck({
      tenantId: input.tenantId,
      useCaseId: useCase?.id,
      checkType: "prompt_injection",
      severity: "high",
      finding: injection.findings.join("; "),
      blocked: true,
    });
    return {
      ok: false,
      code: "prompt_injection_blocked",
      reason: `Prompt injection patterns detected: ${injection.findings.join(", ")}`,
    };
  }

  const { redacted, findings: piiFindings } = redactPii(joined);
  if (piiFindings.length) {
    await recordSecurityCheck({
      tenantId: input.tenantId,
      useCaseId: useCase?.id,
      checkType: "pii_redaction",
      severity: "medium",
      finding: piiFindings.map((f) => `${f.kind}x${f.count}`).join(", "),
      blocked: false,
    });
  }

  let preferred = input.preferredProvider || "playbook";
  if (useCase) {
    const allowed = (useCase.allowedProviders as string[]) || ["playbook"];
    if (!allowed.includes(preferred) && !allowed.includes("*")) {
      if (allowed.includes("playbook")) preferred = "playbook";
      else {
        return {
          ok: false,
          code: "provider_not_allowed",
          reason: `Provider "${preferred}" not in allowedProviders for use case ${useCase.key}`,
        };
      }
    }
  }
  const providerGate = await assertProviderAllowed(useCase, preferred);
  if (!providerGate.ok) {
    return { ok: false, code: "provider_not_allowed", reason: providerGate.reason };
  }

  const estimatedTokens = estimateTokens(redacted);
  const budget = await assertTokenBudget(useCase, estimatedTokens);
  if (!budget.ok) {
    return { ok: false, code: "token_budget_exceeded", reason: budget.reason };
  }

  return {
    ok: true,
    gate,
    useCase,
    evidenceSummary: redacted,
    piiFindings,
    injectionFindings: [],
    estimatedTokens,
  };
}

export async function finalizeAssistPipeline(input: {
  tenantId: string;
  useCase: AiUseCase | null;
  agentRunId: string;
  narrative: string;
  provider: string;
  modelId: string;
  evidenceEntityIds?: string[];
  tokens: number;
}) {
  if (input.useCase) {
    await consumeTokens(input.useCase.id, input.tokens);
  }

  for (const eid of input.evidenceEntityIds || []) {
    await recordLineage({
      tenantId: input.tenantId,
      useCaseId: input.useCase?.id,
      agentRunId: input.agentRunId,
      stage: "input",
      entityType: "case_evidence",
      entityId: eid,
    });
  }

  await recordLineage({
    tenantId: input.tenantId,
    useCaseId: input.useCase?.id,
    agentRunId: input.agentRunId,
    stage: "model",
    entityType: "model",
    entityId: `${input.provider}/${input.modelId}`,
  });

  await recordLineage({
    tenantId: input.tenantId,
    useCaseId: input.useCase?.id,
    agentRunId: input.agentRunId,
    stage: "output",
    entityType: "narrative",
    entityId: input.agentRunId,
    detail: { chars: input.narrative.length },
  });

  const hallu = scoreHallucinationRisk(input.narrative);
  if (hallu.risk !== "low") {
    await recordSecurityCheck({
      tenantId: input.tenantId,
      useCaseId: input.useCase?.id,
      agentRunId: input.agentRunId,
      checkType: "hallucination_risk",
      severity: hallu.risk,
      finding: hallu.flags.join(", ") || "elevated",
      blocked: false,
    });
  }

  return {
    hallucination: hallu,
    disclosure: hallu.disclosure,
    governanceExtras: {
      tokensEstimated: input.tokens,
      residencyRegion: input.useCase?.residencyRegion ?? null,
      retentionDays: input.useCase?.retentionDays ?? null,
      disclosureRequired: input.useCase?.disclosureRequired ?? true,
      annexIiiCategory: input.useCase?.annexIiiCategory ?? null,
      dpiaStatus: input.useCase?.dpiaStatus ?? null,
    },
  };
}

export { governanceStamp };
