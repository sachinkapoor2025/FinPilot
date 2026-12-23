/** Runs Agent 1 and stores the result. It writes only assessments and pending recommendations. */
import { govAgentExecutions, govAssessments, govRecommendations } from "@finpilot/db";
import { createHash } from "node:crypto";
import { and, asc, desc, eq, gt, sql } from "drizzle-orm";
import { getAiProvider } from "../../lib/ai/provider.js";
import { writeAudit } from "../../lib/audit.js";
import { getDb } from "../../lib/db.js";
import { agentExecutionSchema } from "./agent-contracts.js";
import { requestAdvice } from "./agent-llm.js";
import { buildAssessment, type AgentInput } from "./agent-pipeline.js";
import { findFramework } from "./framework-catalog.js";
import { listAdoptions } from "./framework-repository.js";
import * as register from "./register-repository.js";
import { getScoring, RuleError } from "./register-service.js";
import { findAiSystem, findOrgProfile } from "./repository.js";
import type { Actor } from "./service.js";

const RUNS_PER_MINUTE = 5;

export function agentStatus() {
  const provider = getAiProvider();
  return { aiConfigured: Boolean(provider), model: provider?.model ?? null };
}

async function collectInput(actor: Actor, aiSystemId: string): Promise<AgentInput | null> {
  const system = await findAiSystem(actor.tenantId, aiSystemId);
  if (!system) return null;
  const frameworks = (await listAdoptions(actor.tenantId))
    .map((a) => findFramework(a.frameworkId))
    .filter((f) => f !== undefined);
  if (!frameworks.length) throw new RuleError("no_framework", "Adopt at least one framework before running an assessment");
  const [organisation, controls, risks, policies, scoring] = await Promise.all([
    findOrgProfile(actor.tenantId),
    register.listControls(actor.tenantId),
    register.listRisks(actor.tenantId),
    register.listPolicies(actor.tenantId),
    getScoring(actor),
  ]);
  return {
    organisation: organisation ?? null,
    system,
    frameworks,
    controls,
    risks: risks.filter((r) => r.aiSystemId === aiSystemId && r.status !== "closed"),
    policyTypes: policies.map((p) => p.type),
    scoring,
  };
}

export async function runAssessment(actor: Actor, aiSystemId: string, useAi: boolean) {
  const db = getDb();
  const [recent] = await db.select({ n: sql<number>`count(*)::int` }).from(govAssessments)
    .where(and(eq(govAssessments.tenantId, actor.tenantId), gt(govAssessments.createdAt, sql`now() - interval '1 minute'`)));
  if (recent.n >= RUNS_PER_MINUTE) throw new RuleError("rate_limited", "Too many runs. Wait a minute and try again");

  const input = await collectInput(actor, aiSystemId);
  if (!input) return null;

  const provider = useAi ? getAiProvider() : null;
  if (useAi && !provider) throw new RuleError("ai_not_configured", "No LLM API key is configured");
  let advice = null;
  let aiError: string | null = null;
  if (provider) {
    try {
      advice = await requestAdvice(provider, input);
    } catch (error) {
      // Fall back to the rule-based result and say so.
      aiError = error instanceof Error ? error.message.slice(0, 200) : "AI request failed";
    }
  }
  const { result, recommendations } = buildAssessment(input, advice);

  const assessment = await db.transaction(async (tx) => {
    const [row] = await tx.insert(govAssessments).values({
      tenantId: actor.tenantId,
      aiSystemId,
      mode: advice ? "ai_assisted" : "rules",
      model: advice ? provider!.model : null,
      aiError,
      result,
      createdByUserId: actor.userId,
    }).returning();
    if (recommendations.length) {
      await tx.insert(govRecommendations).values(
        recommendations.map((r, position) => ({ ...r, position, tenantId: actor.tenantId, assessmentId: row.id })),
      );
    }
    // Frameworks are versioned files, so their ids identify the content.
    const inputSnapshot = JSON.parse(
      JSON.stringify({ ...input, frameworks: input.frameworks.map((f) => f.id) }),
    ) as Record<string, unknown>;
    const execution = agentExecutionSchema.parse({
      agentRole: "builder",
      agentName: "AI Governance Architect",
      mode: row.mode,
      model: row.model,
      assessmentId: row.id,
      inputSnapshot,
      inputSha256: createHash("sha256").update(JSON.stringify(inputSnapshot)).digest("hex"),
    });
    await tx.insert(govAgentExecutions).values({ ...execution, tenantId: actor.tenantId });
    return row;
  });

  await writeAudit({
    tenantId: actor.tenantId,
    actorUserId: actor.userId,
    action: "governance.assessment.run",
    resourceType: "assessment",
    resourceId: assessment.id,
    detail: { aiSystemId, mode: assessment.mode, model: assessment.model, sentToAi: Boolean(provider), aiError },
  });
  return getAssessment(actor, assessment.id);
}

export async function listAssessments(actor: Actor) {
  return getDb().select({
    id: govAssessments.id, aiSystemId: govAssessments.aiSystemId, mode: govAssessments.mode,
    createdAt: govAssessments.createdAt,
  }).from(govAssessments).where(eq(govAssessments.tenantId, actor.tenantId))
    .orderBy(desc(govAssessments.createdAt)).limit(50);
}

export async function getAssessment(actor: Actor, id: string) {
  const db = getDb();
  const row = await db.query.govAssessments.findFirst({
    where: and(eq(govAssessments.id, id), eq(govAssessments.tenantId, actor.tenantId)),
  });
  if (!row) return null;
  const recommendations = await db.select().from(govRecommendations)
    .where(and(eq(govRecommendations.assessmentId, id), eq(govRecommendations.tenantId, actor.tenantId)))
    .orderBy(asc(govRecommendations.position));
  const executions = await db.select({
    id: govAgentExecutions.id, agentRole: govAgentExecutions.agentRole, inputSha256: govAgentExecutions.inputSha256,
  }).from(govAgentExecutions)
    .where(and(eq(govAgentExecutions.assessmentId, id), eq(govAgentExecutions.tenantId, actor.tenantId)));
  return { ...row, recommendations, executions };
}
