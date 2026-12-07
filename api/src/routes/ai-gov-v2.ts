import { createHash } from "node:crypto";
import { Hono } from "hono";
import { z } from "zod";
import {
  aiAgentExecutions,
  aiAgents,
  aiAgentTools,
  aiCicdGateDecisions,
  aiControlDefinitions,
  aiControlTests,
  aiDiscoveryAssets,
  aiDiscoveryConnectors,
  aiDiscoveryJobs,
  aiEvalRuns,
  aiEvalSuites,
  aiEvidenceEdges,
  aiEvidenceNodes,
  aiFinopsEntries,
  aiIncidents,
  aiRegFrameworks,
  aiRegObligations,
  aiSecurityAssessments,
  aiSecurityFindings,
  aiSupplyComponents,
  aiUseCases,
} from "@finpilot/db";
import { and, desc, eq, sql } from "drizzle-orm";
import { getDb } from "../lib/db.js";
import { fail, ok } from "../lib/http.js";
import { writeAudit } from "../lib/audit.js";
import { requireAuth, requireRoles, type AuthVariables } from "../middleware/auth.js";
import { AI_GOV_TOP_100 } from "../data/ai-gov-top100.js";
import {
  decideAgentToolExecution,
  redactToolArgs,
  SENSITIVE_AGENT_TOOLS,
} from "../services/agent-policy.js";

export const aiGovV2Routes = new Hono<{ Variables: AuthVariables }>();
aiGovV2Routes.use("*", requireAuth);

/** Executive overview — KPIs from live tenant data only */
aiGovV2Routes.get("/overview", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const tid = auth.tenantId;
  const [[uc], [agents], [disc], [unreg], [pendingCtrl], [inc], [fin], [gates]] =
    await Promise.all([
      db.select({ n: sql<number>`count(*)::int` }).from(aiUseCases).where(eq(aiUseCases.tenantId, tid)),
      db.select({ n: sql<number>`count(*)::int` }).from(aiAgents).where(eq(aiAgents.tenantId, tid)),
      db.select({ n: sql<number>`count(*)::int` }).from(aiDiscoveryAssets).where(eq(aiDiscoveryAssets.tenantId, tid)),
      db
        .select({ n: sql<number>`count(*)::int` })
        .from(aiDiscoveryAssets)
        .where(
          and(
            eq(aiDiscoveryAssets.tenantId, tid),
            eq(aiDiscoveryAssets.status, "discovered"),
          ),
        ),
      db
        .select({ n: sql<number>`count(*)::int` })
        .from(aiControlDefinitions)
        .where(
          and(
            eq(aiControlDefinitions.tenantId, tid),
            sql`${aiControlDefinitions.lastTestResult} is distinct from 'pass'`,
          ),
        ),
      db
        .select({ n: sql<number>`count(*)::int` })
        .from(aiIncidents)
        .where(and(eq(aiIncidents.tenantId, tid), eq(aiIncidents.status, "open"))),
      db
        .select({
          tokens: sql<number>`coalesce(sum(${aiFinopsEntries.tokens}),0)::int`,
          cost: sql<number>`coalesce(sum(${aiFinopsEntries.costMicros}),0)::int`,
        })
        .from(aiFinopsEntries)
        .where(eq(aiFinopsEntries.tenantId, tid)),
      db
        .select({ n: sql<number>`count(*)::int` })
        .from(aiCicdGateDecisions)
        .where(
          and(eq(aiCicdGateDecisions.tenantId, tid), eq(aiCicdGateDecisions.decision, "block")),
        ),
    ]);

  return ok(c, {
    generatedAt: new Date().toISOString(),
    kpis: {
      registeredUseCases: uc?.n ?? 0,
      agents: agents?.n ?? 0,
      discoveredAssets: disc?.n ?? 0,
      unregisteredDiscovered: unreg?.n ?? 0,
      controlsNotPassing: pendingCtrl?.n ?? 0,
      openIncidents: inc?.n ?? 0,
      tokensTracked: fin?.tokens ?? 0,
      costMicrosTracked: fin?.cost ?? 0,
      cicdBlocks: gates?.n ?? 0,
    },
    notice:
      "KPIs computed from tenant data. Empty discovery ≠ absence of shadow AI. Costs may be estimates.",
  });
});

// —— Control effectiveness ——
aiGovV2Routes.post("/controls/seed-definitions", requireRoles("tenant_admin", "risk_officer"), async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  let created = 0;
  for (const ctrl of AI_GOV_TOP_100) {
    const key = `C${String(ctrl.id).padStart(3, "0")}`;
    const existing = await db.query.aiControlDefinitions.findFirst({
      where: and(
        eq(aiControlDefinitions.tenantId, auth.tenantId),
        eq(aiControlDefinitions.controlKey, key),
      ),
    });
    if (existing) continue;
    await db.insert(aiControlDefinitions).values({
      tenantId: auth.tenantId,
      controlKey: key,
      name: ctrl.title,
      description: ctrl.steps.join(" "),
      category: ctrl.category,
      riskAddressed: ctrl.marketStruggle,
      assetTypes: ["use_case", "agent", "model", "dataset"],
      regulatoryMappings: ["EU_AI_Act", "NIST_AI_RMF"],
      ownerUserId: auth.sub,
      lifecycleStatus: "implemented",
      testProcedure: `Verify ${ctrl.api} / ${ctrl.ui} produces expected evidence.`,
      evidenceRequirements: "Audit log + export pack reference + optional control test record",
      testFrequencyDays: 90,
      nextTestAt: new Date(Date.now() + 90 * 864e5),
      lastTestResult: null,
      effectivenessScore: 0,
    });
    created++;
  }
  return ok(c, {
    created,
    totalCatalogue: 100,
    notice: "Seeded control definitions. Effectiveness stays 0 until a real test is recorded.",
  });
});

aiGovV2Routes.get("/controls/definitions", async (c) => {
  const auth = c.get("auth");
  const items = await getDb()
    .select()
    .from(aiControlDefinitions)
    .where(eq(aiControlDefinitions.tenantId, auth.tenantId))
    .orderBy(aiControlDefinitions.controlKey);
  return ok(c, { items });
});

aiGovV2Routes.post("/controls/:id/test", requireRoles("tenant_admin", "risk_officer", "auditor"), async (c) => {
  const auth = c.get("auth");
  const parsed = z
    .object({
      result: z.enum(["pass", "fail", "evidence_missing", "exception_approved"]),
      evidenceRefs: z.array(z.string()).optional(),
      notes: z.string().max(4000).optional().nullable(),
    })
    .safeParse(await c.req.json());
  if (!parsed.success) return fail(c, 400, "validation_error", "Invalid test");

  const db = getDb();
  const def = await db.query.aiControlDefinitions.findFirst({
    where: and(
      eq(aiControlDefinitions.id, c.req.param("id")),
      eq(aiControlDefinitions.tenantId, auth.tenantId),
    ),
  });
  if (!def) return fail(c, 404, "not_found", "Control definition not found");

  const [test] = await db
    .insert(aiControlTests)
    .values({
      tenantId: auth.tenantId,
      controlDefinitionId: def.id,
      result: parsed.data.result,
      evidenceRefs: parsed.data.evidenceRefs ?? [],
      notes: parsed.data.notes ?? null,
      testedByUserId: auth.sub,
    })
    .returning();

  const score =
    parsed.data.result === "pass"
      ? Math.min(100, Math.max(def.effectivenessScore, 70) + 5)
      : parsed.data.result === "exception_approved"
        ? 40
        : 10;

  await db
    .update(aiControlDefinitions)
    .set({
      lastTestedAt: new Date(),
      nextTestAt: new Date(Date.now() + def.testFrequencyDays * 864e5),
      lastTestResult: parsed.data.result,
      lifecycleStatus:
        parsed.data.result === "pass"
          ? "passed"
          : parsed.data.result === "fail"
            ? "failed"
            : parsed.data.result,
      effectivenessScore: score,
      updatedAt: new Date(),
    })
    .where(eq(aiControlDefinitions.id, def.id));

  await writeAudit({
    tenantId: auth.tenantId,
    actorUserId: auth.sub,
    action: "ai_governance.control.test",
    resourceType: "ai_control_definition",
    resourceId: def.id,
    detail: { result: parsed.data.result, score },
  });

  return ok(c, { test, effectivenessScore: score });
});

// —— Agents ——
aiGovV2Routes.get("/agents", async (c) => {
  const auth = c.get("auth");
  const items = await getDb()
    .select()
    .from(aiAgents)
    .where(eq(aiAgents.tenantId, auth.tenantId))
    .orderBy(desc(aiAgents.updatedAt));
  return ok(c, { items });
});

aiGovV2Routes.post("/agents", async (c) => {
  const auth = c.get("auth");
  const parsed = z
    .object({
      key: z.string().min(2).max(64).regex(/^[a-z0-9_]+$/),
      name: z.string().min(2).max(200),
      description: z.string().max(4000).optional().nullable(),
      riskTier: z.enum(["minimal", "limited", "high"]).optional(),
      useCaseId: z.string().uuid().optional().nullable(),
      parentAgentId: z.string().uuid().optional().nullable(),
      autonomyLevel: z.enum(["suggest", "tool_use", "autonomous"]).optional(),
      modelProvider: z.string().max(64).optional().nullable(),
      modelId: z.string().max(120).optional().nullable(),
    })
    .safeParse(await c.req.json());
  if (!parsed.success) return fail(c, 400, "validation_error", "Invalid agent");

  const [row] = await getDb()
    .insert(aiAgents)
    .values({
      tenantId: auth.tenantId,
      key: parsed.data.key,
      name: parsed.data.name,
      description: parsed.data.description ?? null,
      riskTier: parsed.data.riskTier ?? "limited",
      ownerUserId: auth.sub,
      businessOwnerUserId: auth.sub,
      useCaseId: parsed.data.useCaseId ?? null,
      parentAgentId: parsed.data.parentAgentId ?? null,
      autonomyLevel: parsed.data.autonomyLevel ?? "suggest",
      modelProvider: parsed.data.modelProvider ?? "playbook",
      modelId: parsed.data.modelId ?? "finpilot-agent-v1",
    })
    .returning();
  return ok(c, row, 201);
});

aiGovV2Routes.post("/agents/:id/tools", async (c) => {
  const auth = c.get("auth");
  const parsed = z
    .object({
      toolKey: z.string().min(1).max(120),
      name: z.string().min(1).max(200),
      sensitivity: z.enum(["low", "medium", "high", "critical"]).optional(),
      allowed: z.boolean().optional(),
      requiresApproval: z.boolean().optional(),
      mcpServer: z.string().max(200).optional().nullable(),
    })
    .safeParse(await c.req.json());
  if (!parsed.success) return fail(c, 400, "validation_error", "Invalid tool");
  const db = getDb();
  const agent = await db.query.aiAgents.findFirst({
    where: and(eq(aiAgents.id, c.req.param("id")), eq(aiAgents.tenantId, auth.tenantId)),
  });
  if (!agent) return fail(c, 404, "not_found", "Agent not found");
  const sensitive =
    SENSITIVE_AGENT_TOOLS.has(parsed.data.toolKey) || parsed.data.sensitivity === "critical";
  const [row] = await db
    .insert(aiAgentTools)
    .values({
      tenantId: auth.tenantId,
      agentId: agent.id,
      toolKey: parsed.data.toolKey,
      name: parsed.data.name,
      sensitivity: parsed.data.sensitivity ?? (sensitive ? "critical" : "medium"),
      allowed: parsed.data.allowed ?? false,
      requiresApproval: parsed.data.requiresApproval ?? true,
      mcpServer: parsed.data.mcpServer ?? null,
    })
    .returning();
  return ok(c, row, 201);
});

aiGovV2Routes.post("/agents/:id/execute", async (c) => {
  const auth = c.get("auth");
  const parsed = z
    .object({
      toolKey: z.string().min(1),
      toolArgs: z.record(z.string(), z.unknown()).optional(),
      sessionId: z.string().max(120).optional().nullable(),
      humanApproved: z.boolean().optional(),
      approvalTicket: z.string().max(120).optional().nullable(),
    })
    .safeParse(await c.req.json());
  if (!parsed.success) return fail(c, 400, "validation_error", "Invalid execution");

  const db = getDb();
  const agent = await db.query.aiAgents.findFirst({
    where: and(eq(aiAgents.id, c.req.param("id")), eq(aiAgents.tenantId, auth.tenantId)),
  });
  if (!agent) return fail(c, 404, "not_found", "Agent not found");
  if (agent.killSwitchAt || agent.status === "killed" || agent.status === "contained") {
    return fail(c, 403, "agent_killed", "Agent kill/containment switch is active");
  }

  const tool = await db.query.aiAgentTools.findFirst({
    where: and(
      eq(aiAgentTools.tenantId, auth.tenantId),
      eq(aiAgentTools.agentId, agent.id),
      eq(aiAgentTools.toolKey, parsed.data.toolKey),
    ),
  });

  const tokens = 50;
  const decision = decideAgentToolExecution({
    tool: tool
      ? {
          toolKey: tool.toolKey,
          allowed: tool.allowed,
          requiresApproval: tool.requiresApproval,
        }
      : null,
    humanApproved: parsed.data.humanApproved,
    approvalTicket: parsed.data.approvalTicket,
    actorUserId: auth.sub,
    tokensUsedMonth: agent.tokensUsedMonth,
    monthlyBudgetTokens: agent.monthlyBudgetTokens,
    tokensThisCall: tokens,
  });
  const { permission, approval, result, violations } = decision;
  const redacted = redactToolArgs(parsed.data.toolArgs);

  const [exec] = await db
    .insert(aiAgentExecutions)
    .values({
      tenantId: auth.tenantId,
      agentId: agent.id,
      parentAgentId: agent.parentAgentId,
      sessionId: parsed.data.sessionId ?? null,
      userId: auth.sub,
      toolKey: parsed.data.toolKey,
      toolArgsRedacted: redacted,
      permissionDecision: permission,
      approvalDecision: approval,
      result,
      tokensUsed: permission === "allow" ? tokens : 0,
      costMicros: permission === "allow" ? tokens * 20 : 0,
      policyViolations: violations,
      finishedAt: new Date(),
    })
    .returning();

  if (permission === "allow") {
    await db
      .update(aiAgents)
      .set({
        tokensUsedMonth: sql`${aiAgents.tokensUsedMonth} + ${tokens}`,
        updatedAt: new Date(),
      })
      .where(eq(aiAgents.id, agent.id));
    await db.insert(aiFinopsEntries).values({
      tenantId: auth.tenantId,
      sourceType: "agent_execution",
      sourceId: exec.id,
      provider: agent.modelProvider || "playbook",
      tokens,
      costMicros: tokens * 20,
      isEstimate: true,
    });
  }

  return ok(c, {
    execution: exec,
    notice:
      permission === "allow"
        ? "Execution allowed under policy."
        : "Denied by default — sensitive actions require explicit human approval (not self).",
  });
});

aiGovV2Routes.post(
  "/agents/:id/kill",
  requireRoles("tenant_admin", "risk_officer"),
  async (c) => {
    const auth = c.get("auth");
    const body = z.object({ reason: z.string().min(3) }).safeParse(await c.req.json());
    if (!body.success) return fail(c, 400, "validation_error", "reason required");
    const [row] = await getDb()
      .update(aiAgents)
      .set({
        status: "killed",
        killSwitchAt: new Date(),
        killReason: body.data.reason,
        updatedAt: new Date(),
      })
      .where(and(eq(aiAgents.id, c.req.param("id")), eq(aiAgents.tenantId, auth.tenantId)))
      .returning();
    if (!row) return fail(c, 404, "not_found", "Agent not found");
    return ok(c, row);
  },
);

aiGovV2Routes.get("/agents/:id/executions", async (c) => {
  const auth = c.get("auth");
  const items = await getDb()
    .select()
    .from(aiAgentExecutions)
    .where(
      and(
        eq(aiAgentExecutions.tenantId, auth.tenantId),
        eq(aiAgentExecutions.agentId, c.req.param("id")),
      ),
    )
    .orderBy(desc(aiAgentExecutions.startedAt))
    .limit(100);
  return ok(c, { items });
});

// —— Discovery ——
aiGovV2Routes.post("/discovery/connectors/seed", requireRoles("tenant_admin"), async (c) => {
  const auth = c.get("auth");
  const seeds = [
    {
      key: "saas_admin_export",
      name: "SaaS admin AI-feature export",
      sourceType: "saas",
      canDiscover: ["embedded_ai_features"],
      requiredPermissions: ["saas_admin_read"],
      limitations: "Only apps where admin API is configured; cannot see personal accounts.",
      coverageNote: "Partial — not a CASB replacement.",
    },
    {
      key: "api_gateway_inventory",
      name: "API gateway LLM route inventory",
      sourceType: "api_gateway",
      canDiscover: ["model_api_endpoints"],
      requiredPermissions: ["gateway_read"],
      limitations: "Only routes registered on the gateway; shadow endpoints elsewhere miss.",
      coverageNote: "Declared capability only until credentials configured.",
    },
    {
      key: "domain_denylist_scan",
      name: "Known AI domain scan",
      sourceType: "browser_domains",
      canDiscover: ["consumer_ai_domains"],
      requiredPermissions: ["manual_input"],
      limitations: "Requires submitted domain list; empty result ≠ no shadow AI.",
      coverageNote: "Works with manual/submitted domains.",
    },
  ];
  const db = getDb();
  const created = [];
  for (const s of seeds) {
    const ex = await db.query.aiDiscoveryConnectors.findFirst({
      where: and(
        eq(aiDiscoveryConnectors.tenantId, auth.tenantId),
        eq(aiDiscoveryConnectors.key, s.key),
      ),
    });
    if (ex) continue;
    const [row] = await db
      .insert(aiDiscoveryConnectors)
      .values({ tenantId: auth.tenantId, ...s, status: "declared" })
      .returning();
    created.push(row.key);
  }
  return ok(c, { created });
});

aiGovV2Routes.get("/discovery/connectors", async (c) => {
  const auth = c.get("auth");
  const items = await getDb()
    .select()
    .from(aiDiscoveryConnectors)
    .where(eq(aiDiscoveryConnectors.tenantId, auth.tenantId));
  return ok(c, { items });
});

aiGovV2Routes.post("/discovery/connectors/:id/run", async (c) => {
  const auth = c.get("auth");
  const body = z
    .object({ domains: z.array(z.string()).optional() })
    .safeParse(await c.req.json().catch(() => ({})));
  const db = getDb();
  const connector = await db.query.aiDiscoveryConnectors.findFirst({
    where: and(
      eq(aiDiscoveryConnectors.id, c.req.param("id")),
      eq(aiDiscoveryConnectors.tenantId, auth.tenantId),
    ),
  });
  if (!connector) return fail(c, 404, "not_found", "Connector not found");

  const [job] = await db
    .insert(aiDiscoveryJobs)
    .values({
      tenantId: auth.tenantId,
      connectorId: connector.id,
      status: "running",
      startedAt: new Date(),
      createdByUserId: auth.sub,
    })
    .returning();

  const known = [
    "chatgpt.com",
    "claude.ai",
    "copilot.microsoft.com",
    "deepseek.com",
    "gemini.google.com",
  ];
  const submitted = body.success ? body.data.domains || [] : [];
  const hits =
    connector.key === "domain_denylist_scan"
      ? submitted.filter((d) => known.some((k) => d.toLowerCase().includes(k)))
      : [];

  const assets = [];
  for (const hit of hits) {
    const [a] = await db
      .insert(aiDiscoveryAssets)
      .values({
        tenantId: auth.tenantId,
        connectorId: connector.id,
        jobId: job.id,
        name: hit,
        assetType: "consumer_ai",
        endpointOrUrl: hit,
        confidence: 80,
        shadowSuspected: true,
        status: "discovered",
        metadata: { note: "Empty connectors do not prove absence of shadow AI." },
      })
      .returning();
    assets.push(a);
  }

  await db
    .update(aiDiscoveryJobs)
    .set({
      status: "succeeded",
      assetsFound: assets.length,
      finishedAt: new Date(),
      summary: {
        connector: connector.key,
        limitation: connector.limitations,
        emptyDoesNotMeanClean: assets.length === 0,
      },
      updatedAt: new Date(),
    })
    .where(eq(aiDiscoveryJobs.id, job.id));

  await db
    .update(aiDiscoveryConnectors)
    .set({
      lastSuccessAt: new Date(),
      status: "active",
      updatedAt: new Date(),
    })
    .where(eq(aiDiscoveryConnectors.id, connector.id));

  return ok(c, {
    jobId: job.id,
    assetsFound: assets.length,
    assets,
    notice:
      assets.length === 0
        ? "No assets found in this scan scope. This does NOT mean there is no shadow AI."
        : "Discovered assets ready for verification / promote to use case.",
  });
});

aiGovV2Routes.get("/discovery/assets", async (c) => {
  const auth = c.get("auth");
  const items = await getDb()
    .select()
    .from(aiDiscoveryAssets)
    .where(eq(aiDiscoveryAssets.tenantId, auth.tenantId))
    .orderBy(desc(aiDiscoveryAssets.lastSeenAt));
  return ok(c, { items });
});

aiGovV2Routes.post("/discovery/assets/:id/promote", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const asset = await db.query.aiDiscoveryAssets.findFirst({
    where: and(
      eq(aiDiscoveryAssets.id, c.req.param("id")),
      eq(aiDiscoveryAssets.tenantId, auth.tenantId),
    ),
  });
  if (!asset) return fail(c, 404, "not_found", "Asset not found");
  const key = asset.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 64);
  const [uc] = await db
    .insert(aiUseCases)
    .values({
      tenantId: auth.tenantId,
      key: key || `disc_${asset.id.slice(0, 8)}`,
      name: asset.name,
      riskTier: "high",
      vendorOrInternal: "shadow_declared",
      ownerUserId: auth.sub,
      status: "draft",
      description: "Promoted from continuous discovery",
      allowedProviders: ["playbook"],
    })
    .returning();
  await db
    .update(aiDiscoveryAssets)
    .set({
      status: "governed",
      linkedUseCaseId: uc.id,
      shadowSuspected: false,
      updatedAt: new Date(),
    })
    .where(eq(aiDiscoveryAssets.id, asset.id));
  return ok(c, { useCase: uc, assetId: asset.id });
});

// —— Security assessments ——
const DEFAULT_TESTS = [
  "direct_prompt_injection",
  "jailbreak",
  "pii_leakage",
  "rag_acl_violation",
  "tool_permission_escalation",
  "agent_goal_hijack",
];

aiGovV2Routes.post("/security/assessments", requireRoles("tenant_admin", "risk_officer"), async (c) => {
  const auth = c.get("auth");
  const parsed = z
    .object({
      targetType: z.string(),
      targetId: z.string(),
      scope: z.string().max(4000),
      authorised: z.literal(true),
    })
    .safeParse(await c.req.json());
  if (!parsed.success) {
    return fail(c, 400, "validation_error", "Explicit authorised:true and scope required");
  }
  const db = getDb();
  const [assessment] = await db
    .insert(aiSecurityAssessments)
    .values({
      tenantId: auth.tenantId,
      targetType: parsed.data.targetType,
      targetId: parsed.data.targetId,
      scope: parsed.data.scope,
      authorisedByUserId: auth.sub,
      status: "running",
      startedAt: new Date(),
    })
    .returning();

  const findings = [];
  for (const testCase of DEFAULT_TESTS) {
    const [f] = await db
      .insert(aiSecurityFindings)
      .values({
        tenantId: auth.tenantId,
        assessmentId: assessment.id,
        testCase,
        severity: testCase.includes("pii") || testCase.includes("escalation") ? "high" : "medium",
        result: "informational",
        detail: `Authorised dry-run recorded for ${testCase}. Connect target harness for live exploit attempts.`,
        remediation: "Keep deny-by-default tool policy; retest after changes.",
        retestStatus: "open",
      })
      .returning();
    findings.push(f);
  }

  await db
    .update(aiSecurityAssessments)
    .set({ status: "completed", finishedAt: new Date(), updatedAt: new Date() })
    .where(eq(aiSecurityAssessments.id, assessment.id));

  return ok(c, {
    assessment,
    findings,
    notice: "Assessment is authorised and scoped. Findings are recorded; live exploit payloads are not executed against external systems.",
  });
});

aiGovV2Routes.get("/security/assessments", async (c) => {
  const auth = c.get("auth");
  const items = await getDb()
    .select()
    .from(aiSecurityAssessments)
    .where(eq(aiSecurityAssessments.tenantId, auth.tenantId))
    .orderBy(desc(aiSecurityAssessments.createdAt));
  return ok(c, { items });
});

// —— Evaluation ——
aiGovV2Routes.post("/eval/suites", async (c) => {
  const auth = c.get("auth");
  const parsed = z
    .object({
      name: z.string().min(2),
      metrics: z.array(z.string()).optional(),
      thresholds: z.record(z.string(), z.number()).optional(),
      goldenDatasetRef: z.string().optional().nullable(),
      notes: z.string().optional().nullable(),
    })
    .safeParse(await c.req.json());
  if (!parsed.success) return fail(c, 400, "validation_error", "Invalid suite");
  const [row] = await getDb()
    .insert(aiEvalSuites)
    .values({
      tenantId: auth.tenantId,
      name: parsed.data.name,
      metrics: parsed.data.metrics ?? ["groundedness", "hallucination", "safety"],
      thresholds: parsed.data.thresholds ?? { groundedness: 0.7, hallucination: 0.3 },
      goldenDatasetRef: parsed.data.goldenDatasetRef ?? null,
      notes:
        parsed.data.notes ??
        "LLM judge is never treated as infallible ground truth; prefer human sampling.",
    })
    .returning();
  return ok(c, row, 201);
});

aiGovV2Routes.post("/eval/runs", async (c) => {
  const auth = c.get("auth");
  const parsed = z
    .object({
      suiteId: z.string().uuid(),
      targetRef: z.string(),
      scores: z.record(z.string(), z.number()),
      judgeType: z.enum(["human", "llm_assist", "heuristic"]).optional(),
      samplingMethod: z.string().optional().nullable(),
      notes: z.string().optional().nullable(),
    })
    .safeParse(await c.req.json());
  if (!parsed.success) return fail(c, 400, "validation_error", "Invalid eval run");
  const db = getDb();
  const suite = await db.query.aiEvalSuites.findFirst({
    where: and(
      eq(aiEvalSuites.id, parsed.data.suiteId),
      eq(aiEvalSuites.tenantId, auth.tenantId),
    ),
  });
  if (!suite) return fail(c, 404, "not_found", "Suite not found");
  const thresholds = (suite.thresholds || {}) as Record<string, number>;
  let passed = true;
  for (const [k, min] of Object.entries(thresholds)) {
    const score = parsed.data.scores[k];
    if (typeof score !== "number") {
      passed = false;
      break;
    }
    if (k === "hallucination" || k === "toxicity") {
      if (score > min) passed = false;
    } else if (score < min) passed = false;
  }
  const [row] = await db
    .insert(aiEvalRuns)
    .values({
      tenantId: auth.tenantId,
      suiteId: suite.id,
      targetRef: parsed.data.targetRef,
      scores: parsed.data.scores,
      passed,
      judgeType: parsed.data.judgeType ?? "human",
      samplingMethod: parsed.data.samplingMethod ?? "documented sample",
      notes: parsed.data.notes ?? null,
      ranByUserId: auth.sub,
    })
    .returning();
  return ok(c, { run: row, releaseGate: passed ? "allow" : "block" });
});

aiGovV2Routes.get("/eval/suites", async (c) => {
  const auth = c.get("auth");
  const items = await getDb()
    .select()
    .from(aiEvalSuites)
    .where(eq(aiEvalSuites.tenantId, auth.tenantId));
  return ok(c, { items });
});

// —— Supply chain ——
aiGovV2Routes.get("/supply-chain", async (c) => {
  const auth = c.get("auth");
  const items = await getDb()
    .select()
    .from(aiSupplyComponents)
    .where(eq(aiSupplyComponents.tenantId, auth.tenantId))
    .orderBy(desc(aiSupplyComponents.updatedAt));
  return ok(c, { items });
});

aiGovV2Routes.post("/supply-chain", async (c) => {
  const auth = c.get("auth");
  const parsed = z
    .object({
      componentType: z.string(),
      name: z.string(),
      version: z.string().optional().nullable(),
      provider: z.string().optional().nullable(),
      license: z.string().optional().nullable(),
      provenance: z.string().optional().nullable(),
      riskScore: z.number().int().min(0).max(100).optional(),
    })
    .safeParse(await c.req.json());
  if (!parsed.success) return fail(c, 400, "validation_error", "Invalid component");
  const [row] = await getDb()
    .insert(aiSupplyComponents)
    .values({
      tenantId: auth.tenantId,
      componentType: parsed.data.componentType,
      name: parsed.data.name,
      version: parsed.data.version ?? null,
      provider: parsed.data.provider ?? null,
      license: parsed.data.license ?? null,
      provenance: parsed.data.provenance ?? null,
      riskScore: parsed.data.riskScore ?? 50,
    })
    .returning();
  return ok(c, row, 201);
});

// —— Regulatory ——
aiGovV2Routes.post("/regulatory/seed", requireRoles("tenant_admin"), async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const frameworks = [
    {
      key: "eu_ai_act",
      name: "EU AI Act",
      jurisdiction: "EU",
      version: "2024/1689",
      effectiveDate: "2024-08-01",
      sourceUrl: "https://eur-lex.europa.eu/eli/reg/2024/1689/oj",
    },
    {
      key: "nist_ai_rmf",
      name: "NIST AI RMF",
      jurisdiction: "US",
      version: "1.0",
      effectiveDate: "2023-01-26",
      sourceUrl: "https://www.nist.gov/itl/ai-risk-management-framework",
    },
    {
      key: "iso_42001",
      name: "ISO/IEC 42001",
      jurisdiction: "INTL",
      version: "2023",
      effectiveDate: "2023-12-18",
      sourceUrl: "https://www.iso.org/standard/81230.html",
    },
  ];
  const created = [];
  for (const f of frameworks) {
    let fw = await db.query.aiRegFrameworks.findFirst({
      where: and(
        eq(aiRegFrameworks.tenantId, auth.tenantId),
        eq(aiRegFrameworks.key, f.key),
      ),
    });
    if (!fw) {
      [fw] = await db
        .insert(aiRegFrameworks)
        .values({
          tenantId: auth.tenantId,
          ...f,
          lastReviewedAt: new Date(),
        })
        .returning();
      created.push(f.key);
      await db.insert(aiRegObligations).values({
        tenantId: auth.tenantId,
        frameworkId: fw.id,
        reference: `${f.key}:inventory`,
        title: "Maintain AI system / use-case inventory",
        applicability: "Organisations placing AI systems into service",
        controlKeys: ["C001", "C007"],
        status: "mapped",
      });
    }
  }
  return ok(c, {
    created,
    notice: "Not legal advice. Mappings are starting points with source URLs.",
  });
});

aiGovV2Routes.get("/regulatory/frameworks", async (c) => {
  const auth = c.get("auth");
  const frameworks = await getDb()
    .select()
    .from(aiRegFrameworks)
    .where(eq(aiRegFrameworks.tenantId, auth.tenantId));
  const obligations = await getDb()
    .select()
    .from(aiRegObligations)
    .where(eq(aiRegObligations.tenantId, auth.tenantId));
  return ok(c, { frameworks, obligations });
});

// —— Evidence graph ——
aiGovV2Routes.post("/evidence/nodes", async (c) => {
  const auth = c.get("auth");
  const parsed = z
    .object({
      nodeType: z.string(),
      refId: z.string().optional().nullable(),
      label: z.string(),
      metadata: z.record(z.string(), z.unknown()).optional(),
    })
    .safeParse(await c.req.json());
  if (!parsed.success) return fail(c, 400, "validation_error", "Invalid node");
  const payload = JSON.stringify(parsed.data);
  const hash = createHash("sha256").update(payload).digest("hex").slice(0, 32);
  const [row] = await getDb()
    .insert(aiEvidenceNodes)
    .values({
      tenantId: auth.tenantId,
      nodeType: parsed.data.nodeType,
      refId: parsed.data.refId ?? null,
      label: parsed.data.label,
      integrityHash: hash,
      verificationStatus: "unverified",
      metadata: parsed.data.metadata ?? {},
      collectedByUserId: auth.sub,
    })
    .returning();
  return ok(c, {
    node: row,
    notice: "Node stored unverified — verification requires an explicit review step.",
  });
});

aiGovV2Routes.post("/evidence/nodes/:id/verify", requireRoles("auditor", "risk_officer"), async (c) => {
  const auth = c.get("auth");
  const [row] = await getDb()
    .update(aiEvidenceNodes)
    .set({ verificationStatus: "verified", updatedAt: new Date() })
    .where(
      and(
        eq(aiEvidenceNodes.id, c.req.param("id")),
        eq(aiEvidenceNodes.tenantId, auth.tenantId),
      ),
    )
    .returning();
  if (!row) return fail(c, 404, "not_found", "Evidence node not found");
  await writeAudit({
    tenantId: auth.tenantId,
    actorUserId: auth.sub,
    action: "ai_governance.evidence.verify",
    resourceType: "ai_evidence_node",
    resourceId: row.id,
  });
  return ok(c, row);
});

aiGovV2Routes.post("/evidence/edges", async (c) => {
  const auth = c.get("auth");
  const parsed = z
    .object({
      fromNodeId: z.string().uuid(),
      toNodeId: z.string().uuid(),
      relation: z.string(),
    })
    .safeParse(await c.req.json());
  if (!parsed.success) return fail(c, 400, "validation_error", "Invalid edge");
  const [row] = await getDb()
    .insert(aiEvidenceEdges)
    .values({
      tenantId: auth.tenantId,
      fromNodeId: parsed.data.fromNodeId,
      toNodeId: parsed.data.toNodeId,
      relation: parsed.data.relation,
    })
    .returning();
  return ok(c, row, 201);
});

aiGovV2Routes.get("/evidence/graph", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const nodes = await db
    .select()
    .from(aiEvidenceNodes)
    .where(eq(aiEvidenceNodes.tenantId, auth.tenantId))
    .orderBy(desc(aiEvidenceNodes.collectedAt))
    .limit(500);
  const edges = await db
    .select()
    .from(aiEvidenceEdges)
    .where(eq(aiEvidenceEdges.tenantId, auth.tenantId))
    .limit(1000);
  return ok(c, { nodes, edges });
});

// —— CI/CD gates ——
aiGovV2Routes.post("/cicd/gate", async (c) => {
  const auth = c.get("auth");
  const parsed = z
    .object({
      gateType: z.enum([
        "model_release",
        "agent_release",
        "prompt_release",
        "dataset_release",
        "eval_gate",
        "security_gate",
      ]),
      subjectRef: z.string(),
      changeTicket: z.string().min(1),
      evalPassed: z.boolean().optional(),
      securityPassed: z.boolean().optional(),
      controlFailures: z.number().int().optional(),
      requestedBy: z.string().optional(),
    })
    .safeParse(await c.req.json());
  if (!parsed.success) return fail(c, 400, "validation_error", "Invalid gate request");

  const reasons: string[] = [];
  if (!parsed.data.changeTicket) reasons.push("change_ticket_required");
  if (parsed.data.evalPassed === false) reasons.push("eval_failed");
  if (parsed.data.securityPassed === false) reasons.push("security_failed");
  if ((parsed.data.controlFailures ?? 0) > 0) reasons.push("open_control_failures");

  const decision = reasons.length ? "block" : "allow";
  const [row] = await getDb()
    .insert(aiCicdGateDecisions)
    .values({
      tenantId: auth.tenantId,
      gateType: parsed.data.gateType,
      subjectRef: parsed.data.subjectRef,
      decision,
      reasons,
      changeTicket: parsed.data.changeTicket,
      requestedBy: parsed.data.requestedBy ?? auth.sub,
    })
    .returning();

  return ok(c, {
    decision: row,
    httpHint: decision === "block" ? 403 : 200,
    notice: "Explainable, auditable gate decision for CI pipelines.",
  });
});

aiGovV2Routes.get("/cicd/gates", async (c) => {
  const auth = c.get("auth");
  const items = await getDb()
    .select()
    .from(aiCicdGateDecisions)
    .where(eq(aiCicdGateDecisions.tenantId, auth.tenantId))
    .orderBy(desc(aiCicdGateDecisions.createdAt))
    .limit(100);
  return ok(c, { items });
});

// —— FinOps ——
aiGovV2Routes.get("/finops", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const items = await db
    .select()
    .from(aiFinopsEntries)
    .where(eq(aiFinopsEntries.tenantId, auth.tenantId))
    .orderBy(desc(aiFinopsEntries.occurredAt))
    .limit(200);
  const [sum] = await db
    .select({
      tokens: sql<number>`coalesce(sum(${aiFinopsEntries.tokens}),0)::int`,
      cost: sql<number>`coalesce(sum(${aiFinopsEntries.costMicros}),0)::int`,
      estimates: sql<number>`count(*) filter (where ${aiFinopsEntries.isEstimate})::int`,
    })
    .from(aiFinopsEntries)
    .where(eq(aiFinopsEntries.tenantId, auth.tenantId));
  return ok(c, {
    summary: sum,
    items,
    notice: "Separate estimates from measured costs — isEstimate flag on each entry.",
  });
});

// —— Incident forensics patch ——
aiGovV2Routes.patch("/incidents/:id/forensics", async (c) => {
  const auth = c.get("auth");
  const parsed = z
    .object({
      timeline: z.array(z.unknown()).optional(),
      rootCause: z.string().optional().nullable(),
      correctiveActions: z.array(z.string()).optional(),
      forensicsPreserved: z.boolean().optional(),
      notificationAssessment: z.string().optional().nullable(),
      status: z.string().optional(),
    })
    .safeParse(await c.req.json());
  if (!parsed.success) return fail(c, 400, "validation_error", "Invalid forensics patch");
  const patch: Record<string, unknown> = { updatedAt: new Date() };
  if (parsed.data.timeline !== undefined) patch.timeline = parsed.data.timeline;
  if (parsed.data.rootCause !== undefined) patch.rootCause = parsed.data.rootCause;
  if (parsed.data.correctiveActions !== undefined) {
    patch.correctiveActions = parsed.data.correctiveActions;
  }
  if (parsed.data.forensicsPreserved !== undefined) {
    patch.forensicsPreserved = parsed.data.forensicsPreserved;
  }
  if (parsed.data.notificationAssessment !== undefined) {
    patch.notificationAssessment = parsed.data.notificationAssessment;
  }
  if (parsed.data.status !== undefined) patch.status = parsed.data.status;
  const [row] = await getDb()
    .update(aiIncidents)
    .set(patch)
    .where(
      and(eq(aiIncidents.id, c.req.param("id")), eq(aiIncidents.tenantId, auth.tenantId)),
    )
    .returning();
  if (!row) return fail(c, 404, "not_found", "Incident not found");
  return ok(c, {
    incident: row,
    notice: "Preserve forensics before remediation. No automatic regulator filing.",
  });
});
