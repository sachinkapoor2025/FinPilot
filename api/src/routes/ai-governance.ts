import { Hono } from "hono";
import { agentRuns } from "@finpilot/db";
import { desc, eq, sql } from "drizzle-orm";
import { getDb } from "../lib/db.js";
import { ok } from "../lib/http.js";
import { requireAuth, type AuthVariables } from "../middleware/auth.js";
import { oidcConfigured } from "../lib/oidc.js";

export const aiGovernanceRoutes = new Hono<{ Variables: AuthVariables }>();
aiGovernanceRoutes.use("*", requireAuth);

const MODEL_INVENTORY = [
  {
    id: "finpilot-aml-playbook-v1",
    provider: "playbook",
    purpose: "AML investigation narrative assist",
    decisionBinding: false,
    autoSar: false,
    policyVersion: "finpilot-ai-gov-v1",
  },
  {
    id: "finpilot-credit-playbook-v1",
    provider: "playbook",
    purpose: "Credit memo / underwriting assist",
    decisionBinding: false,
    autoDecision: false,
    policyVersion: "finpilot-ai-gov-v1",
  },
  {
    id: "finpilot-claims-playbook-v1",
    provider: "playbook",
    purpose: "Claims investigation assist",
    decisionBinding: false,
    autoDecision: false,
    policyVersion: "finpilot-ai-gov-v1",
  },
  {
    id: process.env.OPENAI_MODEL || "gpt-4o-mini",
    provider: "openai",
    purpose: "Optional narrative enrichment gateway",
    decisionBinding: false,
    enabled: Boolean(process.env.OPENAI_API_KEY?.trim()),
    policyVersion: "finpilot-ai-gov-v1",
  },
];

aiGovernanceRoutes.get("/inventory", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const recent = await db
    .select({
      id: agentRuns.id,
      agentKey: agentRuns.agentKey,
      modelProvider: agentRuns.modelProvider,
      modelId: agentRuns.modelId,
      status: agentRuns.status,
      createdAt: agentRuns.createdAt,
      output: agentRuns.output,
    })
    .from(agentRuns)
    .where(eq(agentRuns.tenantId, auth.tenantId))
    .orderBy(desc(agentRuns.createdAt))
    .limit(50);

  const [counts] = await db
    .select({ runs: sql<number>`count(*)::int` })
    .from(agentRuns)
    .where(eq(agentRuns.tenantId, auth.tenantId));

  return ok(c, {
    models: MODEL_INVENTORY,
    controls: {
      suggestionOnly: true,
      noAutoSar: true,
      noAutoCreditDecision: true,
      noAutoClaimsSettlement: true,
      dualControlApprovals: true,
      promptHashRecorded: true,
      oidcConfigured: oidcConfigured(),
      llmGatewayConfigured: Boolean(process.env.OPENAI_API_KEY?.trim()),
    },
    usage: {
      agentRuns: counts?.runs ?? 0,
      recent,
    },
    notice:
      "AI governance inventory for exam evidence. Models never bind credit, claims, or SAR filings.",
  });
});
