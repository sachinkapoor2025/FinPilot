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
import { packDisclaimer, runPackAssist } from "../services/pack-assist.js";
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

export function createInvestigationPackRoutes(opts: {
  pack: string;
  casePrefix: string;
  auditPrefix: string;
  approvalType: string;
}) {
  const routes = new Hono<{ Variables: AuthVariables }>();
  routes.use("*", requireAuth);

  async function nextCaseNumber(tenantId: string) {
    const db = getDb();
    const [row] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(investigationCases)
      .where(
        and(
          eq(investigationCases.tenantId, tenantId),
          eq(investigationCases.pack, opts.pack),
        ),
      );
    const n = (row?.count ?? 0) + 1;
    return `${opts.casePrefix}-${String(n).padStart(5, "0")}`;
  }

  routes.get("/cases", async (c) => {
    const auth = c.get("auth");
    const db = getDb();
    const q = c.req.query("q")?.trim();
    const status = c.req.query("status");
    const page = Math.max(1, Number(c.req.query("page") || 1));
    const pageSize = Math.min(100, Math.max(1, Number(c.req.query("pageSize") || 20)));
    const offset = (page - 1) * pageSize;
    const filters = [
      eq(investigationCases.tenantId, auth.tenantId),
      eq(investigationCases.pack, opts.pack),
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
      disclaimer: packDisclaimer(opts.pack),
    });
  });

  routes.post("/cases", async (c) => {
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
        pack: opts.pack,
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
      action: `${opts.auditPrefix}.case.create`,
      resourceType: "investigation_case",
      resourceId: row.id,
      detail: { caseNumber: row.caseNumber, pack: opts.pack },
    });
    return ok(c, row, 201);
  });

  routes.get("/cases/:id", async (c) => {
    const auth = c.get("auth");
    const db = getDb();
    const row = await db.query.investigationCases.findFirst({
      where: and(
        eq(investigationCases.id, c.req.param("id")),
        eq(investigationCases.tenantId, auth.tenantId),
        eq(investigationCases.pack, opts.pack),
      ),
    });
    if (!row) return fail(c, 404, "not_found", "Case not found");
    const evidence = await db
      .select()
      .from(caseEvidence)
      .where(
        and(eq(caseEvidence.caseId, row.id), eq(caseEvidence.tenantId, auth.tenantId)),
      )
      .orderBy(desc(caseEvidence.createdAt));
    return ok(c, { case: row, evidence, disclaimer: packDisclaimer(opts.pack) });
  });

  routes.patch("/cases/:id", async (c) => {
    const auth = c.get("auth");
    const body = z
      .object({
        status: z.string().max(32).optional(),
        summary: z.string().max(8000).optional().nullable(),
        narrativeDraft: z.string().max(50000).optional().nullable(),
        narrativeFinal: z.string().max(50000).optional().nullable(),
        severity: z.enum(["critical", "high", "medium", "low"]).optional(),
      })
      .safeParse(await c.req.json());
    if (!body.success) {
      return fail(c, 400, "validation_error", "Invalid patch", body.error.flatten());
    }
    const db = getDb();
    const existing = await db.query.investigationCases.findFirst({
      where: and(
        eq(investigationCases.id, c.req.param("id")),
        eq(investigationCases.tenantId, auth.tenantId),
        eq(investigationCases.pack, opts.pack),
      ),
    });
    if (!existing) return fail(c, 404, "not_found", "Case not found");
    const [updated] = await db
      .update(investigationCases)
      .set({ ...body.data, updatedAt: new Date() })
      .where(eq(investigationCases.id, existing.id))
      .returning();
    await writeAudit({
      tenantId: auth.tenantId,
      actorUserId: auth.sub,
      action: `${opts.auditPrefix}.case.update`,
      resourceType: "investigation_case",
      resourceId: existing.id,
      detail: body.data,
    });
    return ok(c, updated);
  });

  routes.post("/cases/:id/evidence", async (c) => {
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
        eq(investigationCases.pack, opts.pack),
      ),
    });
    if (!existing) return fail(c, 404, "not_found", "Case not found");
    const [row] = await db
      .insert(caseEvidence)
      .values({
        tenantId: auth.tenantId,
        caseId: existing.id,
        kind: parsed.data.kind || "note",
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
      action: `${opts.auditPrefix}.evidence.create`,
      resourceType: "case_evidence",
      resourceId: row.id,
      detail: { caseId: existing.id },
    });
    return ok(c, row, 201);
  });

  routes.post("/cases/:id/assist", async (c) => {
    const auth = c.get("auth");
    const db = getDb();
    const existing = await db.query.investigationCases.findFirst({
      where: and(
        eq(investigationCases.id, c.req.param("id")),
        eq(investigationCases.tenantId, auth.tenantId),
        eq(investigationCases.pack, opts.pack),
      ),
    });
    if (!existing) return fail(c, 404, "not_found", "Case not found");

    const evidence = await db
      .select()
      .from(caseEvidence)
      .where(
        and(eq(caseEvidence.caseId, existing.id), eq(caseEvidence.tenantId, auth.tenantId)),
      );

    const pipeline = await prepareAssistPipeline({
      tenantId: auth.tenantId,
      packOrKey: opts.pack,
      title: existing.title,
      evidenceTexts: evidence.map((e) => `${e.label}: ${e.content || ""}`),
      preferredProvider: process.env.OPENAI_API_KEY?.trim() ? "openai" : "playbook",
    });
    if (!pipeline.ok) {
      return fail(c, 403, pipeline.code, pipeline.reason);
    }
    const useGate = pipeline.gate;

    const assist = runPackAssist(opts.pack, {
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

    const [run] = await db
      .insert(agentRuns)
      .values({
        tenantId: auth.tenantId,
        caseId: existing.id,
        agentKey: `${opts.pack}.assist`,
        agentVersion: "0.1.0",
        status: "succeeded",
        trigger: "manual",
        input: { caseId: existing.id },
        output: {
          governance: {
            promptHash: llm.promptHash,
            policyVersion: llm.policyVersion,
            suggestionOnly: true,
            noAutoDecision: true,
            ...governanceStamp(useGate),
          },
          usedLlm: llm.usedLlm,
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

    const [updated] = await db
      .update(investigationCases)
      .set({
        narrativeDraft: `${assist.narrativeDraft}\n\n_${finalized.disclosure}_`,
        status: existing.status === "open" ? "investigating" : existing.status,
        updatedAt: new Date(),
      })
      .where(eq(investigationCases.id, existing.id))
      .returning();

    await writeAudit({
      tenantId: auth.tenantId,
      actorUserId: auth.sub,
      action: `${opts.auditPrefix}.assist.run`,
      resourceType: "agent_run",
      resourceId: run.id,
      detail: {
        caseId: existing.id,
        promptHash: llm.promptHash,
        modelId: llm.modelId,
      },
    });

    return ok(c, {
      case: updated,
      run,
      assist: {
        ...assist,
        governance: {
          promptHash: llm.promptHash,
          policyVersion: llm.policyVersion,
          suggestionOnly: true,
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

  routes.post("/cases/:id/request-approval", async (c) => {
    const auth = c.get("auth");
    const body = z
      .object({ rationale: z.string().max(4000).optional() })
      .safeParse(await c.req.json().catch(() => ({})));
    const db = getDb();
    const existing = await db.query.investigationCases.findFirst({
      where: and(
        eq(investigationCases.id, c.req.param("id")),
        eq(investigationCases.tenantId, auth.tenantId),
        eq(investigationCases.pack, opts.pack),
      ),
    });
    if (!existing) return fail(c, 404, "not_found", "Case not found");
    if (!existing.narrativeDraft && !existing.narrativeFinal) {
      return fail(c, 400, "narrative_required", "Run AI assist or write a narrative first");
    }

    const [reqRow] = await db
      .insert(approvalRequests)
      .values({
        tenantId: auth.tenantId,
        caseId: existing.id,
        type: opts.approvalType,
        title: `${opts.pack} dual-control — ${existing.caseNumber}`,
        status: "pending",
        level: 2,
        requestedByUserId: auth.sub,
        payload: {
          pack: opts.pack,
          caseNumber: existing.caseNumber,
          rationale: body.success ? body.data.rationale || null : null,
          notice: "Dual-control required. Requester cannot self-approve.",
        },
      })
      .returning();

    await db
      .update(investigationCases)
      .set({ status: "pending_approval", updatedAt: new Date() })
      .where(eq(investigationCases.id, existing.id));

    await writeAudit({
      tenantId: auth.tenantId,
      actorUserId: auth.sub,
      action: `${opts.auditPrefix}.approval.request`,
      resourceType: "approval_request",
      resourceId: reqRow.id,
      detail: { caseId: existing.id },
    });

    return ok(c, {
      approval: reqRow,
      notice: "Approval requested. A different user must decide (SoD).",
    });
  });

  return routes;
}

export const creditRoutes = createInvestigationPackRoutes({
  pack: "credit",
  casePrefix: "CRD",
  auditPrefix: "credit",
  approvalType: "credit_decision",
});

export const claimsRoutes = createInvestigationPackRoutes({
  pack: "claims",
  casePrefix: "CLM",
  auditPrefix: "claims",
  approvalType: "claims_decision",
});
