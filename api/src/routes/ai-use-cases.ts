import { Hono } from "hono";
import { z } from "zod";
import { aiUseCases, approvalRequests } from "@finpilot/db";
import { and, desc, eq, sql } from "drizzle-orm";
import { getDb } from "../lib/db.js";
import { fail, ok } from "../lib/http.js";
import { writeAudit } from "../lib/audit.js";
import { requireAuth, requireRoles, type AuthVariables } from "../middleware/auth.js";

const createSchema = z.object({
  key: z
    .string()
    .min(2)
    .max(64)
    .regex(/^[a-z0-9_]+$/),
  name: z.string().min(2).max(200),
  description: z.string().max(4000).optional().nullable(),
  intendedPurpose: z.string().max(4000).optional().nullable(),
  riskTier: z.enum(["prohibited", "high", "limited", "minimal"]).default("limited"),
  humanOversight: z.enum(["required", "advisory", "none"]).default("required"),
  decisionBinding: z.boolean().default(false),
  vendorOrInternal: z.enum(["internal", "vendor", "shadow_declared"]).default("internal"),
  ownerUserId: z.string().uuid().optional().nullable(),
  challengerUserId: z.string().uuid().optional().nullable(),
  modelRefs: z.array(z.unknown()).optional(),
});

const patchSchema = createSchema.partial().omit({ key: true }).extend({
  status: z
    .enum(["draft", "pending_approval", "approved", "paused", "killed"])
    .optional(),
  annexIiiCategory: z.string().max(120).optional().nullable(),
  dpiaStatus: z
    .enum(["not_started", "in_progress", "completed", "waived"])
    .optional(),
  residencyRegion: z.string().max(64).optional(),
  allowedProviders: z.array(z.string()).optional(),
  disclosureRequired: z.boolean().optional(),
  raci: z.record(z.string(), z.string()).optional(),
  retentionDays: z.number().int().min(30).max(3650).optional(),
  monthlyTokenBudget: z.number().int().min(1000).optional(),
});

export const aiUseCaseRoutes = new Hono<{ Variables: AuthVariables }>();
aiUseCaseRoutes.use("*", requireAuth);

const DEFAULT_USE_CASES = [
  {
    key: "aml_investigation",
    name: "AML investigation assist",
    description: "Suggestion-only AML case narrative and hypothesis assist",
    intendedPurpose: "Support human AML investigators; never auto-file SAR",
    riskTier: "high" as const,
    humanOversight: "required" as const,
  },
  {
    key: "credit_memo",
    name: "Credit memo assist",
    description: "Suggestion-only credit underwriting memo assist",
    intendedPurpose: "Draft credit memo inputs for human underwriters",
    riskTier: "high" as const,
    humanOversight: "required" as const,
  },
  {
    key: "claims_investigation",
    name: "Claims investigation assist",
    description: "Suggestion-only claims investigation narrative assist",
    intendedPurpose: "Support claims handlers; never auto-settle",
    riskTier: "high" as const,
    humanOversight: "required" as const,
  },
];

aiUseCaseRoutes.post(
  "/use-cases/seed-defaults",
  requireRoles("tenant_admin", "risk_officer"),
  async (c) => {
    const auth = c.get("auth");
    const db = getDb();
    const created: string[] = [];
    for (const def of DEFAULT_USE_CASES) {
      const existing = await db.query.aiUseCases.findFirst({
        where: and(
          eq(aiUseCases.tenantId, auth.tenantId),
          eq(aiUseCases.key, def.key),
        ),
      });
      if (existing) continue;
      await db.insert(aiUseCases).values({
        tenantId: auth.tenantId,
        key: def.key,
        name: def.name,
        description: def.description,
        intendedPurpose: def.intendedPurpose,
        riskTier: def.riskTier,
        humanOversight: def.humanOversight,
        decisionBinding: false,
        vendorOrInternal: "internal",
        ownerUserId: auth.sub,
        status: "draft",
        modelRefs: [],
        annexIiiCategory:
          def.key === "credit_memo"
            ? "access_to_essential_services_credit"
            : def.key === "aml_investigation"
              ? "law_enforcement_assist"
              : "essential_services_claims",
        dpiaStatus: "not_started",
        residencyRegion: process.env.AWS_REGION || "ap-south-1",
        allowedProviders: ["playbook", "openai"],
        disclosureRequired: true,
        raci: {
          accountable: auth.sub,
          responsible: auth.sub,
          consulted: "compliance_officer",
          informed: "auditor",
        },
        retentionDays: 365,
        monthlyTokenBudget: 500000,
      });
      created.push(def.key);
    }
    await writeAudit({
      tenantId: auth.tenantId,
      actorUserId: auth.sub,
      action: "ai_governance.use_case.seed_defaults",
      resourceType: "ai_use_case",
      detail: { created },
    });
    return ok(c, {
      created,
      notice:
        created.length === 0
          ? "Default use cases already present."
          : "Seeded default Finance pack use cases as draft — assign owners and approve before high-risk assists.",
    });
  },
);

aiUseCaseRoutes.get("/use-cases", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const status = c.req.query("status");
  const riskTier = c.req.query("riskTier");
  const filters = [eq(aiUseCases.tenantId, auth.tenantId)];
  if (status) filters.push(eq(aiUseCases.status, status));
  if (riskTier) filters.push(eq(aiUseCases.riskTier, riskTier));
  const rows = await db
    .select()
    .from(aiUseCases)
    .where(and(...filters))
    .orderBy(desc(aiUseCases.updatedAt));

  const [counts] = await db
    .select({
      total: sql<number>`count(*)::int`,
      approved: sql<number>`count(*) filter (where ${aiUseCases.status} = 'approved')::int`,
      killed: sql<number>`count(*) filter (where ${aiUseCases.status} = 'killed')::int`,
      high: sql<number>`count(*) filter (where ${aiUseCases.riskTier} = 'high')::int`,
    })
    .from(aiUseCases)
    .where(eq(aiUseCases.tenantId, auth.tenantId));

  return ok(c, {
    items: rows,
    summary: counts || { total: 0, approved: 0, killed: 0, high: 0 },
    notice:
      "Operational AI use-case register. Not auto-discovery of shadow SaaS — declare what runs, who owns it, and kill when needed.",
  });
});

aiUseCaseRoutes.post("/use-cases", async (c) => {
  const auth = c.get("auth");
  const parsed = createSchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return fail(c, 400, "validation_error", "Invalid use case", parsed.error.flatten());
  }
  if (parsed.data.decisionBinding) {
    return fail(
      c,
      400,
      "validation_error",
      "decisionBinding cannot be true — FinPilot use cases are suggestion-only",
    );
  }
  if (parsed.data.riskTier === "prohibited") {
    return fail(c, 400, "validation_error", "Cannot create prohibited-tier use cases as runnable");
  }

  const db = getDb();
  const existing = await db.query.aiUseCases.findFirst({
    where: and(
      eq(aiUseCases.tenantId, auth.tenantId),
      eq(aiUseCases.key, parsed.data.key),
    ),
  });
  if (existing) return fail(c, 409, "conflict", "Use case key already exists");

  const [row] = await db
    .insert(aiUseCases)
    .values({
      tenantId: auth.tenantId,
      key: parsed.data.key,
      name: parsed.data.name,
      description: parsed.data.description ?? null,
      intendedPurpose: parsed.data.intendedPurpose ?? null,
      riskTier: parsed.data.riskTier,
      humanOversight: parsed.data.humanOversight,
      decisionBinding: false,
      vendorOrInternal: parsed.data.vendorOrInternal,
      ownerUserId: parsed.data.ownerUserId ?? auth.sub,
      challengerUserId: parsed.data.challengerUserId ?? null,
      modelRefs: parsed.data.modelRefs ?? [],
      status: "draft",
    })
    .returning();

  await writeAudit({
    tenantId: auth.tenantId,
    actorUserId: auth.sub,
    action: "ai_governance.use_case.create",
    resourceType: "ai_use_case",
    resourceId: row.id,
    detail: { key: row.key, riskTier: row.riskTier },
  });

  return ok(c, row, 201);
});

aiUseCaseRoutes.get("/use-cases/:id", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const row = await db.query.aiUseCases.findFirst({
    where: and(
      eq(aiUseCases.id, c.req.param("id")),
      eq(aiUseCases.tenantId, auth.tenantId),
    ),
  });
  if (!row) return fail(c, 404, "not_found", "Use case not found");
  return ok(c, row);
});

aiUseCaseRoutes.patch("/use-cases/:id", async (c) => {
  const auth = c.get("auth");
  const parsed = patchSchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return fail(c, 400, "validation_error", "Invalid patch", parsed.error.flatten());
  }
  if (parsed.data.decisionBinding === true) {
    return fail(c, 400, "validation_error", "decisionBinding cannot be true");
  }

  const db = getDb();
  const existing = await db.query.aiUseCases.findFirst({
    where: and(
      eq(aiUseCases.id, c.req.param("id")),
      eq(aiUseCases.tenantId, auth.tenantId),
    ),
  });
  if (!existing) return fail(c, 404, "not_found", "Use case not found");

  const [updated] = await db
    .update(aiUseCases)
    .set({ ...parsed.data, decisionBinding: false, updatedAt: new Date() })
    .where(eq(aiUseCases.id, existing.id))
    .returning();

  await writeAudit({
    tenantId: auth.tenantId,
    actorUserId: auth.sub,
    action: "ai_governance.use_case.update",
    resourceType: "ai_use_case",
    resourceId: existing.id,
    detail: parsed.data,
  });

  return ok(c, updated);
});

aiUseCaseRoutes.post("/use-cases/:id/request-approval", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const existing = await db.query.aiUseCases.findFirst({
    where: and(
      eq(aiUseCases.id, c.req.param("id")),
      eq(aiUseCases.tenantId, auth.tenantId),
    ),
  });
  if (!existing) return fail(c, 404, "not_found", "Use case not found");
  if (!existing.ownerUserId) {
    return fail(c, 400, "validation_error", "Assign an owner before requesting approval");
  }

  const [reqRow] = await db
    .insert(approvalRequests)
    .values({
      tenantId: auth.tenantId,
      type: "ai_use_case",
      title: `Approve AI use case ${existing.key} (${existing.riskTier})`,
      status: "pending",
      level: existing.riskTier === "high" ? 2 : 1,
      requestedByUserId: auth.sub,
      payload: {
        useCaseId: existing.id,
        key: existing.key,
        riskTier: existing.riskTier,
        notice: "Dual-control required. Requester cannot self-approve.",
      },
    })
    .returning();

  await db
    .update(aiUseCases)
    .set({ status: "pending_approval", updatedAt: new Date() })
    .where(eq(aiUseCases.id, existing.id));

  await writeAudit({
    tenantId: auth.tenantId,
    actorUserId: auth.sub,
    action: "ai_governance.use_case.request_approval",
    resourceType: "approval_request",
    resourceId: reqRow.id,
    detail: { useCaseId: existing.id },
  });

  return ok(c, {
    approval: reqRow,
    notice: "Approval requested. A different user must decide (SoD).",
  });
});

aiUseCaseRoutes.post(
  "/use-cases/:id/kill",
  requireRoles("tenant_admin", "risk_officer", "compliance_officer"),
  async (c) => {
    const auth = c.get("auth");
    const body = z
      .object({ reason: z.string().min(3).max(2000) })
      .safeParse(await c.req.json());
    if (!body.success) {
      return fail(c, 400, "validation_error", "Kill reason required", body.error.flatten());
    }
    const db = getDb();
    const existing = await db.query.aiUseCases.findFirst({
      where: and(
        eq(aiUseCases.id, c.req.param("id")),
        eq(aiUseCases.tenantId, auth.tenantId),
      ),
    });
    if (!existing) return fail(c, 404, "not_found", "Use case not found");

    const [updated] = await db
      .update(aiUseCases)
      .set({
        status: "killed",
        killSwitchAt: new Date(),
        killReason: body.data.reason,
        updatedAt: new Date(),
      })
      .where(eq(aiUseCases.id, existing.id))
      .returning();

    await writeAudit({
      tenantId: auth.tenantId,
      actorUserId: auth.sub,
      action: "ai_governance.use_case.kill",
      resourceType: "ai_use_case",
      resourceId: existing.id,
      detail: { reason: body.data.reason },
    });

    return ok(c, {
      useCase: updated,
      notice: "Kill switch engaged. Further assists for this use case are blocked.",
    });
  },
);

aiUseCaseRoutes.post(
  "/use-cases/:id/resume",
  requireRoles("tenant_admin", "risk_officer"),
  async (c) => {
    const auth = c.get("auth");
    const db = getDb();
    const existing = await db.query.aiUseCases.findFirst({
      where: and(
        eq(aiUseCases.id, c.req.param("id")),
        eq(aiUseCases.tenantId, auth.tenantId),
      ),
    });
    if (!existing) return fail(c, 404, "not_found", "Use case not found");

    const [updated] = await db
      .update(aiUseCases)
      .set({
        status: "approved",
        killSwitchAt: null,
        killReason: null,
        updatedAt: new Date(),
      })
      .where(eq(aiUseCases.id, existing.id))
      .returning();

    await writeAudit({
      tenantId: auth.tenantId,
      actorUserId: auth.sub,
      action: "ai_governance.use_case.resume",
      resourceType: "ai_use_case",
      resourceId: existing.id,
    });

    return ok(c, {
      useCase: updated,
      notice: "Use case resumed to approved. Dual-control history retained in audit.",
    });
  },
);

/** Mark approved after SoD approval decision (callable by admin or after approvals flow) */
aiUseCaseRoutes.post(
  "/use-cases/:id/approve",
  requireRoles("tenant_admin", "risk_officer", "compliance_officer", "auditor"),
  async (c) => {
    const auth = c.get("auth");
    const db = getDb();
    const existing = await db.query.aiUseCases.findFirst({
      where: and(
        eq(aiUseCases.id, c.req.param("id")),
        eq(aiUseCases.tenantId, auth.tenantId),
      ),
    });
    if (!existing) return fail(c, 404, "not_found", "Use case not found");
    if (existing.ownerUserId && existing.ownerUserId === auth.sub) {
      return fail(
        c,
        403,
        "sod_violation",
        "Owner cannot self-approve this AI use case (separation of duties)",
      );
    }

    const [updated] = await db
      .update(aiUseCases)
      .set({ status: "approved", updatedAt: new Date() })
      .where(eq(aiUseCases.id, existing.id))
      .returning();

    await writeAudit({
      tenantId: auth.tenantId,
      actorUserId: auth.sub,
      action: "ai_governance.use_case.approve",
      resourceType: "ai_use_case",
      resourceId: existing.id,
    });

    return ok(c, updated);
  },
);
