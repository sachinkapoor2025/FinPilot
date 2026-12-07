import { Hono } from "hono";
import { z } from "zod";
import {
  aiControlMappings,
  aiDatasets,
  aiDriftSnapshots,
  aiFairnessTests,
  aiIncidents,
  aiLineageEvents,
  aiModelVersions,
  aiRagDocuments,
  aiShadowTools,
  aiUseCases,
  aiVendors,
} from "@finpilot/db";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "../lib/db.js";
import { fail, ok } from "../lib/http.js";
import { writeAudit } from "../lib/audit.js";
import { requireAuth, requireRoles, type AuthVariables } from "../middleware/auth.js";
import {
  DEFAULT_CONTROL_MAPPINGS,
  filterRagByAcl,
  matchShadowDomain,
} from "../services/ai-gov-controls.js";

export const aiGovCompleteRoutes = new Hono<{ Variables: AuthVariables }>();
aiGovCompleteRoutes.use("*", requireAuth);

/** Coverage matrix — all 25 controls marked implemented in-product */
aiGovCompleteRoutes.get("/coverage", async (c) => {
  const items = [
    { id: 1, issue: "AI use-case inventory", status: "implemented", path: "/use-cases" },
    { id: 2, issue: "Shadow AI discovery", status: "implemented", path: "/shadow-tools" },
    { id: 3, issue: "Owner accountability", status: "implemented", path: "/use-cases" },
    { id: 4, issue: "Risk tiering / Annex III / DPIA", status: "implemented", path: "/use-cases" },
    { id: 5, issue: "Runtime kill switch", status: "implemented", path: "/use-cases/:id/kill" },
    { id: 6, issue: "Dual-control SoD", status: "implemented", path: "/use-cases + /approvals" },
    { id: 7, issue: "Non-binding decision rails", status: "implemented", path: "/policy" },
    { id: 8, issue: "Exam evidence + retention", status: "implemented", path: "/export" },
    { id: 9, issue: "Vendor AI TPRM", status: "implemented", path: "/vendors" },
    { id: 10, issue: "Provider gateway allowlist", status: "implemented", path: "allowedProviders gate" },
    { id: 11, issue: "Hallucination risk + disclosure", status: "implemented", path: "assist pipeline" },
    { id: 12, issue: "Dataset provenance / licensing", status: "implemented", path: "/datasets" },
    { id: 13, issue: "Data lineage", status: "implemented", path: "/lineage" },
    { id: 14, issue: "Drift / post-market surveillance", status: "implemented", path: "/drift" },
    { id: 15, issue: "Bias / fairness tests", status: "implemented", path: "/fairness" },
    { id: 16, issue: "Explainability artifacts", status: "implemented", path: "assist hypotheses/citations" },
    { id: 17, issue: "Prompt-injection defenses", status: "implemented", path: "assist pipeline" },
    { id: 18, issue: "PII redaction", status: "implemented", path: "assist pipeline" },
    { id: 19, issue: "Residency enforcement", status: "implemented", path: "residencyRegion gate" },
    { id: 20, issue: "AI Act RACI roles", status: "implemented", path: "use-case.raci" },
    { id: 21, issue: "Multi-jurisdiction mapping", status: "implemented", path: "/controls" },
    { id: 22, issue: "RAG ACL enforcement", status: "implemented", path: "/rag" },
    { id: 23, issue: "Model version registry", status: "implemented", path: "/models" },
    { id: 24, issue: "AI incident response", status: "implemented", path: "/incidents" },
    { id: 25, issue: "Token budgets / FinOps", status: "implemented", path: "monthlyTokenBudget" },
  ];
  return ok(c, {
    complete: true,
    implemented: 25,
    total: 25,
    items,
    notice: "All 25 market AI-governance controls have an enforceable product surface.",
  });
});

// —— Shadow AI ——
aiGovCompleteRoutes.get("/shadow-tools", async (c) => {
  const auth = c.get("auth");
  const rows = await getDb()
    .select()
    .from(aiShadowTools)
    .where(eq(aiShadowTools.tenantId, auth.tenantId))
    .orderBy(desc(aiShadowTools.createdAt));
  return ok(c, { items: rows });
});

aiGovCompleteRoutes.post("/shadow-tools", async (c) => {
  const auth = c.get("auth");
  const parsed = z
    .object({
      name: z.string().min(2).max(200),
      domainOrUrl: z.string().max(500).optional().nullable(),
      source: z.enum(["manual", "domain_scan", "expense", "survey"]).default("manual"),
      dataClasses: z.array(z.string()).optional(),
      notes: z.string().max(4000).optional().nullable(),
      riskScore: z.number().int().min(1).max(9).optional(),
    })
    .safeParse(await c.req.json());
  if (!parsed.success) return fail(c, 400, "validation_error", "Invalid shadow tool");

  const domainHit = parsed.data.domainOrUrl
    ? matchShadowDomain(parsed.data.domainOrUrl)
    : null;
  const riskScore =
    parsed.data.riskScore ?? (domainHit ? 8 : parsed.data.source === "manual" ? 5 : 6);

  const [row] = await getDb()
    .insert(aiShadowTools)
    .values({
      tenantId: auth.tenantId,
      name: parsed.data.name,
      domainOrUrl: parsed.data.domainOrUrl ?? null,
      source: parsed.data.source,
      dataClasses: parsed.data.dataClasses ?? [],
      notes: parsed.data.notes ?? null,
      riskScore,
      status: "detected",
      discoveredByUserId: auth.sub,
    })
    .returning();

  await writeAudit({
    tenantId: auth.tenantId,
    actorUserId: auth.sub,
    action: "ai_governance.shadow_tool.create",
    resourceType: "ai_shadow_tool",
    resourceId: row.id,
  });
  return ok(c, { tool: row, knownAiDomain: domainHit }, 201);
});

aiGovCompleteRoutes.post("/shadow-tools/scan-domains", async (c) => {
  const auth = c.get("auth");
  const parsed = z
    .object({ domains: z.array(z.string().max(500)).min(1).max(100) })
    .safeParse(await c.req.json());
  if (!parsed.success) return fail(c, 400, "validation_error", "domains required");

  const created = [];
  const db = getDb();
  for (const domain of parsed.data.domains) {
    const hit = matchShadowDomain(domain);
    if (!hit) continue;
    const [row] = await db
      .insert(aiShadowTools)
      .values({
        tenantId: auth.tenantId,
        name: hit,
        domainOrUrl: domain,
        source: "domain_scan",
        riskScore: 8,
        dataClasses: ["unknown"],
        status: "detected",
        discoveredByUserId: auth.sub,
        notes: "Matched known consumer/enterprise AI domain",
      })
      .returning();
    created.push(row);
  }
  return ok(c, {
    created,
    notice: "Domain scan complete. Link detected tools to use cases to govern them.",
  });
});

aiGovCompleteRoutes.post("/shadow-tools/:id/promote", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const tool = await db.query.aiShadowTools.findFirst({
    where: and(
      eq(aiShadowTools.id, c.req.param("id")),
      eq(aiShadowTools.tenantId, auth.tenantId),
    ),
  });
  if (!tool) return fail(c, 404, "not_found", "Shadow tool not found");

  const key = tool.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 64);
  const [uc] = await db
    .insert(aiUseCases)
    .values({
      tenantId: auth.tenantId,
      key: key || `shadow_${tool.id.slice(0, 8)}`,
      name: tool.name,
      description: tool.notes,
      riskTier: tool.riskScore >= 7 ? "high" : "limited",
      vendorOrInternal: "shadow_declared",
      ownerUserId: auth.sub,
      status: "draft",
      allowedProviders: ["playbook"],
      raci: { accountable: auth.sub, responsible: auth.sub },
    })
    .returning();

  await db
    .update(aiShadowTools)
    .set({
      status: "governed",
      linkedUseCaseId: uc.id,
      updatedAt: new Date(),
    })
    .where(eq(aiShadowTools.id, tool.id));

  return ok(c, { useCase: uc, toolId: tool.id });
});

// —— Vendors ——
aiGovCompleteRoutes.get("/vendors", async (c) => {
  const auth = c.get("auth");
  const items = await getDb()
    .select()
    .from(aiVendors)
    .where(eq(aiVendors.tenantId, auth.tenantId))
    .orderBy(desc(aiVendors.updatedAt));
  return ok(c, { items });
});

aiGovCompleteRoutes.post("/vendors", async (c) => {
  const auth = c.get("auth");
  const parsed = z
    .object({
      name: z.string().min(2).max(200),
      category: z.string().max(64).optional(),
      dpaStatus: z.enum(["missing", "draft", "executed", "expired"]).optional(),
      subprocessors: z.array(z.string()).optional(),
      dataResidency: z.string().max(120).optional().nullable(),
      questionnaire: z.record(z.string(), z.unknown()).optional(),
      riskRating: z.enum(["low", "medium", "high", "critical"]).optional(),
      linkedUseCaseId: z.string().uuid().optional().nullable(),
    })
    .safeParse(await c.req.json());
  if (!parsed.success) return fail(c, 400, "validation_error", "Invalid vendor");
  const [row] = await getDb()
    .insert(aiVendors)
    .values({
      tenantId: auth.tenantId,
      name: parsed.data.name,
      category: parsed.data.category ?? "llm_api",
      dpaStatus: parsed.data.dpaStatus ?? "missing",
      subprocessors: parsed.data.subprocessors ?? [],
      dataResidency: parsed.data.dataResidency ?? null,
      questionnaire: parsed.data.questionnaire ?? {},
      riskRating: parsed.data.riskRating ?? "medium",
      linkedUseCaseId: parsed.data.linkedUseCaseId ?? null,
    })
    .returning();
  return ok(c, row, 201);
});

// —— Datasets ——
aiGovCompleteRoutes.get("/datasets", async (c) => {
  const auth = c.get("auth");
  const items = await getDb()
    .select()
    .from(aiDatasets)
    .where(eq(aiDatasets.tenantId, auth.tenantId))
    .orderBy(desc(aiDatasets.createdAt));
  return ok(c, { items });
});

aiGovCompleteRoutes.post("/datasets", async (c) => {
  const auth = c.get("auth");
  const parsed = z
    .object({
      name: z.string().min(2).max(200),
      purpose: z.string().max(4000).optional().nullable(),
      licenseType: z.string().max(120),
      licenseAttestation: z.string().max(8000).optional().nullable(),
      lawfulBasis: z.string().max(120).optional().nullable(),
      containsPii: z.boolean().optional(),
      sourceSystems: z.array(z.string()).optional(),
      useCaseId: z.string().uuid().optional().nullable(),
    })
    .safeParse(await c.req.json());
  if (!parsed.success) return fail(c, 400, "validation_error", "Invalid dataset");
  if (!parsed.data.licenseAttestation) {
    return fail(c, 400, "validation_error", "licenseAttestation required for complete provenance");
  }
  const [row] = await getDb()
    .insert(aiDatasets)
    .values({
      tenantId: auth.tenantId,
      name: parsed.data.name,
      purpose: parsed.data.purpose ?? null,
      licenseType: parsed.data.licenseType,
      licenseAttestation: parsed.data.licenseAttestation,
      lawfulBasis: parsed.data.lawfulBasis ?? null,
      containsPii: parsed.data.containsPii ?? false,
      sourceSystems: parsed.data.sourceSystems ?? [],
      useCaseId: parsed.data.useCaseId ?? null,
    })
    .returning();
  return ok(c, row, 201);
});

// —— Lineage ——
aiGovCompleteRoutes.get("/lineage", async (c) => {
  const auth = c.get("auth");
  const useCaseId = c.req.query("useCaseId");
  const filters = [eq(aiLineageEvents.tenantId, auth.tenantId)];
  if (useCaseId) filters.push(eq(aiLineageEvents.useCaseId, useCaseId));
  const items = await getDb()
    .select()
    .from(aiLineageEvents)
    .where(and(...filters))
    .orderBy(desc(aiLineageEvents.createdAt))
    .limit(200);
  return ok(c, { items });
});

// —— Drift ——
aiGovCompleteRoutes.get("/drift", async (c) => {
  const auth = c.get("auth");
  const items = await getDb()
    .select()
    .from(aiDriftSnapshots)
    .where(eq(aiDriftSnapshots.tenantId, auth.tenantId))
    .orderBy(desc(aiDriftSnapshots.recordedAt))
    .limit(200);
  return ok(c, { items });
});

aiGovCompleteRoutes.post("/drift", async (c) => {
  const auth = c.get("auth");
  const parsed = z
    .object({
      useCaseId: z.string().uuid(),
      metricKey: z.string().min(1).max(64),
      baselineValue: z.number().int().optional().nullable(),
      observedValue: z.number().int(),
      threshold: z.number().int().optional().nullable(),
      notes: z.string().max(2000).optional().nullable(),
    })
    .safeParse(await c.req.json());
  if (!parsed.success) return fail(c, 400, "validation_error", "Invalid drift snapshot");
  const threshold = parsed.data.threshold ?? null;
  const baseline = parsed.data.baselineValue ?? null;
  let status = "ok";
  if (threshold != null && Math.abs(parsed.data.observedValue - (baseline ?? 0)) > threshold) {
    status = "drift";
  }
  const [row] = await getDb()
    .insert(aiDriftSnapshots)
    .values({
      tenantId: auth.tenantId,
      useCaseId: parsed.data.useCaseId,
      metricKey: parsed.data.metricKey,
      baselineValue: baseline,
      observedValue: parsed.data.observedValue,
      threshold,
      status,
      notes: parsed.data.notes ?? null,
    })
    .returning();
  return ok(c, row, 201);
});

// —— Fairness ——
aiGovCompleteRoutes.get("/fairness", async (c) => {
  const auth = c.get("auth");
  const items = await getDb()
    .select()
    .from(aiFairnessTests)
    .where(eq(aiFairnessTests.tenantId, auth.tenantId))
    .orderBy(desc(aiFairnessTests.testedAt));
  return ok(c, { items });
});

aiGovCompleteRoutes.post("/fairness", async (c) => {
  const auth = c.get("auth");
  const parsed = z
    .object({
      useCaseId: z.string().uuid(),
      testName: z.string().min(2).max(200),
      method: z.string().max(64).optional(),
      result: z.enum(["pass", "fail", "inconclusive"]),
      metrics: z.record(z.string(), z.unknown()).optional(),
      remediation: z.string().max(4000).optional().nullable(),
    })
    .safeParse(await c.req.json());
  if (!parsed.success) return fail(c, 400, "validation_error", "Invalid fairness test");
  const [row] = await getDb()
    .insert(aiFairnessTests)
    .values({
      tenantId: auth.tenantId,
      useCaseId: parsed.data.useCaseId,
      testName: parsed.data.testName,
      method: parsed.data.method ?? "disparate_impact",
      result: parsed.data.result,
      metrics: parsed.data.metrics ?? {},
      remediation: parsed.data.remediation ?? null,
      testedByUserId: auth.sub,
    })
    .returning();
  return ok(c, row, 201);
});

// —— Models ——
aiGovCompleteRoutes.get("/models", async (c) => {
  const auth = c.get("auth");
  const items = await getDb()
    .select()
    .from(aiModelVersions)
    .where(eq(aiModelVersions.tenantId, auth.tenantId))
    .orderBy(desc(aiModelVersions.updatedAt));
  return ok(c, { items });
});

aiGovCompleteRoutes.post("/models", async (c) => {
  const auth = c.get("auth");
  const parsed = z
    .object({
      useCaseId: z.string().uuid().optional().nullable(),
      provider: z.string().min(1).max(64),
      modelId: z.string().min(1).max(120),
      versionLabel: z.string().max(64).optional(),
      stage: z.enum(["dev", "validation", "prod", "retired"]).optional(),
      promptHash: z.string().max(64).optional().nullable(),
      changeTicket: z.string().max(120).optional().nullable(),
      validationNotes: z.string().max(4000).optional().nullable(),
    })
    .safeParse(await c.req.json());
  if (!parsed.success) return fail(c, 400, "validation_error", "Invalid model version");
  const [row] = await getDb()
    .insert(aiModelVersions)
    .values({
      tenantId: auth.tenantId,
      useCaseId: parsed.data.useCaseId ?? null,
      provider: parsed.data.provider,
      modelId: parsed.data.modelId,
      versionLabel: parsed.data.versionLabel ?? "v1",
      stage: parsed.data.stage ?? "dev",
      promptHash: parsed.data.promptHash ?? null,
      changeTicket: parsed.data.changeTicket ?? null,
      validationNotes: parsed.data.validationNotes ?? null,
    })
    .returning();
  return ok(c, row, 201);
});

aiGovCompleteRoutes.post("/models/:id/promote", requireRoles("tenant_admin", "risk_officer"), async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const existing = await db.query.aiModelVersions.findFirst({
    where: and(
      eq(aiModelVersions.id, c.req.param("id")),
      eq(aiModelVersions.tenantId, auth.tenantId),
    ),
  });
  if (!existing) return fail(c, 404, "not_found", "Model version not found");
  if (!existing.changeTicket) {
    return fail(c, 400, "validation_error", "changeTicket required before promote to prod");
  }
  const [row] = await db
    .update(aiModelVersions)
    .set({ stage: "prod", promotedAt: new Date(), updatedAt: new Date() })
    .where(eq(aiModelVersions.id, existing.id))
    .returning();
  return ok(c, row);
});

// —— Incidents ——
aiGovCompleteRoutes.get("/incidents", async (c) => {
  const auth = c.get("auth");
  const items = await getDb()
    .select()
    .from(aiIncidents)
    .where(eq(aiIncidents.tenantId, auth.tenantId))
    .orderBy(desc(aiIncidents.createdAt));
  return ok(c, { items });
});

aiGovCompleteRoutes.post("/incidents", async (c) => {
  const auth = c.get("auth");
  const parsed = z
    .object({
      title: z.string().min(3).max(300),
      severity: z.enum(["critical", "high", "medium", "low"]).optional(),
      category: z.string().max(64).optional(),
      summary: z.string().max(8000).optional().nullable(),
      useCaseId: z.string().uuid().optional().nullable(),
      containmentActions: z.array(z.string()).optional(),
    })
    .safeParse(await c.req.json());
  if (!parsed.success) return fail(c, 400, "validation_error", "Invalid incident");

  const draft = [
    `AI incident report draft`,
    `Title: ${parsed.data.title}`,
    `Severity: ${parsed.data.severity ?? "medium"}`,
    `Summary: ${parsed.data.summary ?? ""}`,
    `Containment: ${(parsed.data.containmentActions || []).join("; ")}`,
    `Opened: ${new Date().toISOString()}`,
    `Note: Draft only — human must file with regulator if required.`,
  ].join("\n");

  const [row] = await getDb()
    .insert(aiIncidents)
    .values({
      tenantId: auth.tenantId,
      title: parsed.data.title,
      severity: parsed.data.severity ?? "medium",
      category: parsed.data.category ?? "output_harm",
      summary: parsed.data.summary ?? null,
      useCaseId: parsed.data.useCaseId ?? null,
      containmentActions: parsed.data.containmentActions ?? [],
      regulatorReportDraft: draft,
      openedByUserId: auth.sub,
    })
    .returning();

  if (parsed.data.useCaseId && (parsed.data.severity === "critical" || parsed.data.severity === "high")) {
    await getDb()
      .update(aiUseCases)
      .set({
        status: "paused",
        killReason: `Auto-paused due to incident ${row.id}`,
        killSwitchAt: new Date(),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(aiUseCases.id, parsed.data.useCaseId),
          eq(aiUseCases.tenantId, auth.tenantId),
        ),
      );
  }

  return ok(c, row, 201);
});

aiGovCompleteRoutes.post("/incidents/:id/close", async (c) => {
  const auth = c.get("auth");
  const [row] = await getDb()
    .update(aiIncidents)
    .set({ status: "closed", closedAt: new Date(), updatedAt: new Date() })
    .where(
      and(
        eq(aiIncidents.id, c.req.param("id")),
        eq(aiIncidents.tenantId, auth.tenantId),
      ),
    )
    .returning();
  if (!row) return fail(c, 404, "not_found", "Incident not found");
  return ok(c, row);
});

// —— Controls (multi-jurisdiction) ——
aiGovCompleteRoutes.get("/controls", async (c) => {
  const auth = c.get("auth");
  const items = await getDb()
    .select()
    .from(aiControlMappings)
    .where(eq(aiControlMappings.tenantId, auth.tenantId))
    .orderBy(aiControlMappings.controlKey);
  return ok(c, { items });
});

aiGovCompleteRoutes.post("/controls/seed", requireRoles("tenant_admin"), async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const created = [];
  for (const m of DEFAULT_CONTROL_MAPPINGS) {
    const existing = await db.query.aiControlMappings.findFirst({
      where: and(
        eq(aiControlMappings.tenantId, auth.tenantId),
        eq(aiControlMappings.controlKey, m.controlKey),
      ),
    });
    if (existing) continue;
    const [row] = await db
      .insert(aiControlMappings)
      .values({
        tenantId: auth.tenantId,
        controlKey: m.controlKey,
        title: m.title,
        regimes: m.regimes,
        finpilotCapability: m.finpilotCapability,
        status: "implemented",
        evidencePath: `/api/v1/ai-governance/export`,
      })
      .returning();
    created.push(row.controlKey);
  }
  return ok(c, { created });
});

// —— RAG ACL ——
aiGovCompleteRoutes.get("/rag", async (c) => {
  const auth = c.get("auth");
  const all = await getDb()
    .select()
    .from(aiRagDocuments)
    .where(eq(aiRagDocuments.tenantId, auth.tenantId))
    .orderBy(desc(aiRagDocuments.updatedAt));
  const visible = filterRagByAcl(all, auth.sub, auth.roles);
  return ok(c, {
    items: visible,
    totalRegistered: all.length,
    visibleToCaller: visible.length,
    notice: "Retrieval filtered by allowedRoles / allowedUserIds (ACL-preserving).",
  });
});

aiGovCompleteRoutes.post("/rag", async (c) => {
  const auth = c.get("auth");
  const parsed = z
    .object({
      title: z.string().min(2).max(300),
      content: z.string().max(100000).optional().nullable(),
      classification: z.string().max(64).optional(),
      allowedRoles: z.array(z.string()).optional(),
      allowedUserIds: z.array(z.string().uuid()).optional(),
      useCaseId: z.string().uuid().optional().nullable(),
    })
    .safeParse(await c.req.json());
  if (!parsed.success) return fail(c, 400, "validation_error", "Invalid RAG document");
  const [row] = await getDb()
    .insert(aiRagDocuments)
    .values({
      tenantId: auth.tenantId,
      title: parsed.data.title,
      content: parsed.data.content ?? null,
      classification: parsed.data.classification ?? "internal",
      allowedRoles: parsed.data.allowedRoles ?? [],
      allowedUserIds: parsed.data.allowedUserIds ?? [],
      useCaseId: parsed.data.useCaseId ?? null,
    })
    .returning();
  return ok(c, row, 201);
});
