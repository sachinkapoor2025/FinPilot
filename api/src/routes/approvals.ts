import { Hono } from "hono";
import { z } from "zod";
import { aiUseCases, approvalRequests, investigationCases } from "@finpilot/db";
import { and, desc, eq, sql } from "drizzle-orm";
import { getDb } from "../lib/db.js";
import { fail, ok } from "../lib/http.js";
import { writeAudit } from "../lib/audit.js";
import { requireAuth, type AuthVariables } from "../middleware/auth.js";

export const approvalRoutes = new Hono<{ Variables: AuthVariables }>();
approvalRoutes.use("*", requireAuth);

approvalRoutes.get("/", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const status = c.req.query("status") || "pending";
  const page = Math.max(1, Number(c.req.query("page") || 1));
  const pageSize = Math.min(100, Math.max(1, Number(c.req.query("pageSize") || 20)));
  const offset = (page - 1) * pageSize;

  const filters = [eq(approvalRequests.tenantId, auth.tenantId)];
  if (status !== "all") filters.push(eq(approvalRequests.status, status));
  const where = and(...filters);

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(approvalRequests)
    .where(where);
  const rows = await db
    .select()
    .from(approvalRequests)
    .where(where)
    .orderBy(desc(approvalRequests.createdAt))
    .limit(pageSize)
    .offset(offset);

  return ok(c, {
    items: rows,
    page,
    pageSize,
    total: countRow?.count ?? 0,
  });
});

approvalRoutes.post("/:id/decide", async (c) => {
  const auth = c.get("auth");
  const parsed = z
    .object({
      decision: z.enum(["approved", "rejected"]),
      note: z.string().max(5000).optional().nullable(),
    })
    .safeParse(await c.req.json());
  if (!parsed.success) {
    return fail(c, 400, "validation_error", "Invalid decision");
  }

  const db = getDb();
  const existing = await db.query.approvalRequests.findFirst({
    where: and(
      eq(approvalRequests.id, c.req.param("id")),
      eq(approvalRequests.tenantId, auth.tenantId),
    ),
  });
  if (!existing) return fail(c, 404, "not_found", "Approval not found");
  if (existing.status !== "pending") {
    return fail(c, 409, "conflict", "Approval already decided");
  }

  // Separation of duties: requester cannot approve their own request
  if (existing.requestedByUserId && existing.requestedByUserId === auth.sub) {
    return fail(
      c,
      403,
      "forbidden",
      "Separation of duties: you cannot approve your own request",
    );
  }

  const [row] = await db
    .update(approvalRequests)
    .set({
      status: parsed.data.decision,
      decisionNote: parsed.data.note ?? null,
      decidedByUserId: auth.sub,
      decidedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(approvalRequests.id, existing.id),
        eq(approvalRequests.tenantId, auth.tenantId),
      ),
    )
    .returning();

  if (existing.caseId) {
    await db
      .update(investigationCases)
      .set({
        status:
          parsed.data.decision === "approved" ? "escalated" : "investigating",
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(investigationCases.id, existing.caseId),
          eq(investigationCases.tenantId, auth.tenantId),
        ),
      );
  }

  if (existing.type === "ai_use_case") {
    const payload =
      existing.payload && typeof existing.payload === "object"
        ? (existing.payload as { useCaseId?: string })
        : {};
    if (payload.useCaseId) {
      await db
        .update(aiUseCases)
        .set({
          status: parsed.data.decision === "approved" ? "approved" : "draft",
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(aiUseCases.id, payload.useCaseId),
            eq(aiUseCases.tenantId, auth.tenantId),
          ),
        );
    }
  }

  await writeAudit({
    tenantId: auth.tenantId,
    actorUserId: auth.sub,
    action: `approvals.${parsed.data.decision}`,
    resourceType: "approval_request",
    resourceId: row.id,
    detail: {
      type: existing.type,
      caseId: existing.caseId,
      note: parsed.data.note ?? null,
      transmittedToRegulator: false,
    },
  });

  return ok(c, {
    approval: row,
    notice:
      existing.type === "sar_filing"
        ? "Human dual-control recorded. FinPilot did not file a SAR with any regulator."
        : existing.type === "ai_use_case"
          ? "AI use-case approval decision recorded (SoD)."
          : "Decision recorded.",
  });
});
