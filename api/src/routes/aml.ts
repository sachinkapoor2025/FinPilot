import { Hono } from "hono";
import { z } from "zod";
import {
  agentRuns,
  approvalRequests,
  caseEvidence,
  investigationCases,
} from "@finpilot/db";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { getDb } from "../lib/db.js";
import { fail, ok } from "../lib/http.js";
import { writeAudit } from "../lib/audit.js";
import { requireAuth, type AuthVariables } from "../middleware/auth.js";
import { AML_DISCLAIMER, runAmlInvestigationAssist } from "../services/aml-assist.js";
import { enrichNarrativeWithLlm } from "../services/llm-gateway.js";
import {
  finalizeAssistPipeline,
  governanceStamp,
  prepareAssistPipeline,
} from "../services/ai-assist-pipeline.js";

const createSchema = z.object({
  title: z.string().min(3).max(300),
  severity: z.enum(["critical", "high", "medium", "low"]).optional(),
  alertSource: z.string().max(120).optional().nullable(),
  customerRef: z.string().max(200).optional().nullable(),
  summary: z.string().max(8000).optional().nullable(),
  facts: z.record(z.string(), z.unknown()).optional(),
  signals: z.array(z.string().max(500)).optional(),
});

const evidenceSchema = z.object({
  kind: z.string().max(64).optional(),
  label: z.string().min(1).max(300),
  content: z.string().max(20000).optional().nullable(),
  sourceSystem: z.string().max(120).optional().nullable(),
  citation: z.string().max(500).optional().nullable(),
});

async function nextCaseNumber(tenantId: string) {
  const db = getDb();
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(investigationCases)
    .where(eq(investigationCases.tenantId, tenantId));
  const n = (row?.count ?? 0) + 1;
  return `AML-${String(n).padStart(5, "0")}`;
}

export const amlRoutes = new Hono<{ Variables: AuthVariables }>();
amlRoutes.use("*", requireAuth);

amlRoutes.get("/cases", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const q = c.req.query("q")?.trim();
  const status = c.req.query("status");
  const page = Math.max(1, Number(c.req.query("page") || 1));
  const pageSize = Math.min(100, Math.max(1, Number(c.req.query("pageSize") || 20)));
  const offset = (page - 1) * pageSize;

  const filters = [
    eq(investigationCases.tenantId, auth.tenantId),
    eq(investigationCases.pack, "aml_kyc"),
  ];
  if (status) filters.push(eq(investigationCases.status, status));
  if (q) {
    filters.push(
      or(
        ilike(investigationCases.title, `%${q}%`),
        ilike(investigationCases.caseNumber, `%${q}%`),
        ilike(investigationCases.customerRef, `%${q}%`),
      )!,
    );
  }
  const where = and(...filters);

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(investigationCases)
    .where(where);
  const rows = await db
    .select()
    .from(investigationCases)
    .where(where)
    .orderBy(desc(investigationCases.updatedAt))
    .limit(pageSize)
    .offset(offset);

  return ok(c, {
    items: rows,
    page,
    pageSize,
    total: countRow?.count ?? 0,
    disclaimer: AML_DISCLAIMER,
  });
});

amlRoutes.post("/cases", async (c) => {
  const auth = c.get("auth");
  const parsed = createSchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return fail(c, 400, "validation_error", "Invalid case", parsed.error.flatten());
  }
  const db = getDb();
  const caseNumber = await nextCaseNumber(auth.tenantId);
  const [row] = await db
    .insert(investigationCases)
    .values({
      tenantId: auth.tenantId,
      caseNumber,
      pack: "aml_kyc",
      title: parsed.data.title,
      severity: parsed.data.severity ?? "medium",
      alertSource: parsed.data.alertSource ?? null,
      customerRef: parsed.data.customerRef ?? null,
      summary: parsed.data.summary ?? null,
      facts: parsed.data.facts ?? {},
      signals: parsed.data.signals ?? [],
      createdByUserId: auth.sub,
      assignedToUserId: auth.sub,
    })
    .returning();

  await writeAudit({
    tenantId: auth.tenantId,
    actorUserId: auth.sub,
    action: "aml.case.create",
    resourceType: "investigation_case",
    resourceId: row.id,
    detail: { caseNumber: row.caseNumber, title: row.title },
  });

  return ok(c, row, 201);
});

amlRoutes.get("/cases/:id", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const row = await db.query.investigationCases.findFirst({
    where: and(
      eq(investigationCases.id, c.req.param("id")),
      eq(investigationCases.tenantId, auth.tenantId),
    ),
  });
  if (!row) return fail(c, 404, "not_found", "Case not found");

  const evidence = await db
    .select()
    .from(caseEvidence)
    .where(
      and(
        eq(caseEvidence.caseId, row.id),
        eq(caseEvidence.tenantId, auth.tenantId),
      ),
    )
    .orderBy(desc(caseEvidence.createdAt));

  const runs = await db
    .select()
    .from(agentRuns)
    .where(
      and(eq(agentRuns.caseId, row.id), eq(agentRuns.tenantId, auth.tenantId)),
    )
    .orderBy(desc(agentRuns.startedAt))
    .limit(20);

  const approvals = await db
    .select()
    .from(approvalRequests)
    .where(
      and(
        eq(approvalRequests.caseId, row.id),
        eq(approvalRequests.tenantId, auth.tenantId),
      ),
    )
    .orderBy(desc(approvalRequests.createdAt))
    .limit(20);

  return ok(c, {
    case: row,
    evidence,
    agentRuns: runs,
    approvals,
    disclaimer: AML_DISCLAIMER,
  });
});

amlRoutes.patch("/cases/:id", async (c) => {
  const auth = c.get("auth");
  const parsed = createSchema
    .partial()
    .extend({
      status: z
        .enum(["open", "investigating", "pending_approval", "closed", "escalated"])
        .optional(),
      narrativeFinal: z.string().max(50000).optional().nullable(),
    })
    .safeParse(await c.req.json());
  if (!parsed.success) {
    return fail(c, 400, "validation_error", "Invalid case update", parsed.error.flatten());
  }

  const db = getDb();
  const existing = await db.query.investigationCases.findFirst({
    where: and(
      eq(investigationCases.id, c.req.param("id")),
      eq(investigationCases.tenantId, auth.tenantId),
    ),
  });
  if (!existing) return fail(c, 404, "not_found", "Case not found");

  const [row] = await db
    .update(investigationCases)
    .set({
      ...parsed.data,
      updatedAt: new Date(),
      closedAt:
        parsed.data.status === "closed" ? new Date() : existing.closedAt,
    })
    .where(
      and(
        eq(investigationCases.id, existing.id),
        eq(investigationCases.tenantId, auth.tenantId),
      ),
    )
    .returning();

  await writeAudit({
    tenantId: auth.tenantId,
    actorUserId: auth.sub,
    action: "aml.case.update",
    resourceType: "investigation_case",
    resourceId: row.id,
  });

  return ok(c, row);
});

amlRoutes.post("/cases/:id/evidence", async (c) => {
  const auth = c.get("auth");
  const parsed = evidenceSchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return fail(c, 400, "validation_error", "Invalid evidence", parsed.error.flatten());
  }
  const db = getDb();
  const existing = await db.query.investigationCases.findFirst({
    where: and(
      eq(investigationCases.id, c.req.param("id")),
      eq(investigationCases.tenantId, auth.tenantId),
    ),
  });
  if (!existing) return fail(c, 404, "not_found", "Case not found");

  const [row] = await db
    .insert(caseEvidence)
    .values({
      tenantId: auth.tenantId,
      caseId: existing.id,
      kind: parsed.data.kind ?? "note",
      label: parsed.data.label,
      content: parsed.data.content ?? null,
      sourceSystem: parsed.data.sourceSystem ?? null,
      citation: parsed.data.citation ?? null,
      createdByUserId: auth.sub,
    })
    .returning();

  await writeAudit({
    tenantId: auth.tenantId,
    actorUserId: auth.sub,
    action: "aml.evidence.create",
    resourceType: "case_evidence",
    resourceId: row.id,
    detail: { caseId: existing.id },
  });

  return ok(c, row, 201);
});

amlRoutes.post("/cases/:id/assist", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const existing = await db.query.investigationCases.findFirst({
    where: and(
      eq(investigationCases.id, c.req.param("id")),
      eq(investigationCases.tenantId, auth.tenantId),
    ),
  });
  if (!existing) return fail(c, 404, "not_found", "Case not found");

  const evidence = await db
    .select()
    .from(caseEvidence)
    .where(
      and(
        eq(caseEvidence.caseId, existing.id),
        eq(caseEvidence.tenantId, auth.tenantId),
      ),
    );

  const pipeline = await prepareAssistPipeline({
    tenantId: auth.tenantId,
    packOrKey: "aml_kyc",
    title: existing.title,
    evidenceTexts: evidence.map(
      (e) => `${e.label}: ${e.content || ""} [${e.citation || ""}]`,
    ),
    preferredProvider: process.env.OPENAI_API_KEY?.trim() ? "openai" : "playbook",
  });
  if (!pipeline.ok) {
    return fail(c, 403, pipeline.code, pipeline.reason);
  }
  const useGate = pipeline.gate;

  const assist = runAmlInvestigationAssist({
    title: existing.title,
    summary: existing.summary,
    customerRef: existing.customerRef,
    alertSource: existing.alertSource,
    severity: existing.severity,
    facts: (existing.facts as Record<string, unknown>) || {},
    signals: (existing.signals as string[]) || [],
    evidence,
  });

  const llm = await enrichNarrativeWithLlm({
    baseNarrative: assist.narrativeDraft,
    title: existing.title,
    evidenceSummary: pipeline.evidenceSummary,
  });
  assist.narrativeDraft = llm.narrative;
  assist.modelProvider = llm.modelProvider;
  assist.modelId = llm.modelId;
  assist.steps.push({
    name: "optional_llm_gateway",
    detail: llm.usedLlm
      ? `Enriched with ${llm.modelProvider}/${llm.modelId}`
      : "LLM gateway skipped (no OPENAI_API_KEY) — playbook output retained",
    at: new Date().toISOString(),
  });
  assist.steps.push({
    name: "pii_redaction",
    detail:
      pipeline.piiFindings.length > 0
        ? `Redacted ${pipeline.piiFindings.map((f) => f.kind).join(", ")}`
        : "No PII patterns detected",
    at: new Date().toISOString(),
  });

  const [run] = await db
    .insert(agentRuns)
    .values({
      tenantId: auth.tenantId,
      caseId: existing.id,
      agentKey: "aml.investigation_assist",
      agentVersion: "0.1.0",
      status: "succeeded",
      trigger: "manual",
      input: {
        caseId: existing.id,
        evidenceCount: evidence.length,
      },
      output: {
        hypotheses: assist.hypotheses,
        recommendedChecks: assist.recommendedChecks,
        playbookProblems: assist.playbookProblems,
        citations: assist.citations,
        disclaimer: assist.disclaimer,
        autoSar: false,
        usedLlm: llm.usedLlm,
        governance: {
          promptHash: llm.promptHash,
          policyVersion: llm.policyVersion,
          suggestionOnly: llm.suggestionOnly,
          noAutoSar: llm.noAutoSar,
          modelProvider: llm.modelProvider,
          modelId: llm.modelId,
          ...governanceStamp(useGate),
        },
      },
      steps: assist.steps,
      modelProvider: assist.modelProvider,
      modelId: assist.modelId,
      finishedAt: new Date(),
      createdByUserId: auth.sub,
    })
    .returning();

  const finalized = await finalizeAssistPipeline({
    tenantId: auth.tenantId,
    useCase: pipeline.useCase,
    agentRunId: run.id,
    narrative: assist.narrativeDraft,
    provider: llm.modelProvider,
    modelId: llm.modelId,
    evidenceEntityIds: evidence.map((e) => e.id),
    tokens: pipeline.estimatedTokens,
  });

  const priorHypotheses = Array.isArray(existing.hypotheses)
    ? existing.hypotheses
    : [];
  const [updated] = await db
    .update(investigationCases)
    .set({
      narrativeDraft: `${assist.narrativeDraft}\n\n_${finalized.disclosure}_`,
      hypotheses: [
        ...priorHypotheses,
        ...assist.hypotheses.map((h) => ({ ...h, runId: run.id })),
      ],
      playbookProblemIds: assist.playbookProblems.map((p) => p.id),
      status:
        existing.status === "open" ? "investigating" : existing.status,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(investigationCases.id, existing.id),
        eq(investigationCases.tenantId, auth.tenantId),
      ),
    )
    .returning();

  await writeAudit({
    tenantId: auth.tenantId,
    actorUserId: auth.sub,
    action: "aml.assist.run",
    resourceType: "agent_run",
    resourceId: run.id,
    detail: {
      caseId: existing.id,
      modelId: assist.modelId,
      modelProvider: assist.modelProvider,
      promptHash: llm.promptHash,
      policyVersion: llm.policyVersion,
      autoSar: false,
    },
  });

  return ok(c, {
    case: updated,
    run,
    assist: {
      narrativeDraft: assist.narrativeDraft,
      hypotheses: assist.hypotheses,
      recommendedChecks: assist.recommendedChecks,
      playbookProblems: assist.playbookProblems,
      citations: assist.citations,
      disclaimer: assist.disclaimer,
      governance: {
        promptHash: llm.promptHash,
        policyVersion: llm.policyVersion,
        suggestionOnly: true,
        noAutoSar: true,
        modelProvider: llm.modelProvider,
        modelId: llm.modelId,
        usedLlm: llm.usedLlm,
        ...governanceStamp(useGate),
        ...finalized.governanceExtras,
        hallucination: finalized.hallucination,
        disclosure: finalized.disclosure,
        piiRedactions: pipeline.piiFindings,
      },
    },
  });
});

amlRoutes.post("/cases/:id/request-sar-approval", async (c) => {
  const auth = c.get("auth");
  const body = z
    .object({
      note: z.string().max(5000).optional().nullable(),
    })
    .safeParse(await c.req.json().catch(() => ({})));
  if (!body.success) {
    return fail(c, 400, "validation_error", "Invalid request");
  }

  const db = getDb();
  const existing = await db.query.investigationCases.findFirst({
    where: and(
      eq(investigationCases.id, c.req.param("id")),
      eq(investigationCases.tenantId, auth.tenantId),
    ),
  });
  if (!existing) return fail(c, 404, "not_found", "Case not found");

  const narrative =
    existing.narrativeFinal || existing.narrativeDraft || existing.summary;
  if (!narrative) {
    return fail(
      c,
      400,
      "validation_error",
      "Add a narrative (run AI assist or write final narrative) before requesting SAR approval",
    );
  }

  const [approval] = await db
    .insert(approvalRequests)
    .values({
      tenantId: auth.tenantId,
      caseId: existing.id,
      type: "sar_filing",
      title: `SAR dual-control review — ${existing.caseNumber}`,
      status: "pending",
      level: 2,
      payload: {
        caseNumber: existing.caseNumber,
        note: body.data.note ?? null,
        narrativePreview: String(narrative).slice(0, 4000),
        autoFileForbidden: true,
        message:
          "Approval records human intent only. FinPilot does not transmit SARs to regulators.",
      },
      requestedByUserId: auth.sub,
    })
    .returning();

  await db
    .update(investigationCases)
    .set({ status: "pending_approval", updatedAt: new Date() })
    .where(
      and(
        eq(investigationCases.id, existing.id),
        eq(investigationCases.tenantId, auth.tenantId),
      ),
    );

  await writeAudit({
    tenantId: auth.tenantId,
    actorUserId: auth.sub,
    action: "aml.sar_approval.request",
    resourceType: "approval_request",
    resourceId: approval.id,
    detail: { caseId: existing.id },
  });

  return ok(c, { approval, disclaimer: AML_DISCLAIMER }, 201);
});
