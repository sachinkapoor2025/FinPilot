import { Hono } from "hono";
import { z } from "zod";
import { applications } from "@finpilot/db";
import { and, desc, eq, ilike, isNull, sql } from "drizzle-orm";
import { getDb } from "../lib/db.js";
import { fail, ok } from "../lib/http.js";
import { writeAudit } from "../lib/audit.js";
import { requireAuth, type AuthVariables } from "../middleware/auth.js";

const upsertSchema = z.object({
  name: z.string().min(1).max(200),
  code: z.string().max(64).optional().nullable(),
  description: z.string().max(5000).optional().nullable(),
  lifecycle: z.string().max(32).optional(),
  criticality: z.enum(["critical", "high", "medium", "low"]).optional(),
  businessImpact: z.enum(["critical", "high", "medium", "low"]).optional(),
  hosting: z.string().max(64).optional().nullable(),
  techStack: z.record(z.string(), z.unknown()).optional(),
  languages: z.array(z.string()).optional(),
  frameworks: z.array(z.string()).optional(),
  technicalDebtScore: z.number().int().min(0).max(100).optional().nullable(),
  unsupportedTech: z.array(z.string()).optional(),
  eolTech: z.array(z.string()).optional(),
  migrationStrategy: z
    .enum(["rehost", "replatform", "refactor", "repurchase", "retire", "retain"])
    .optional()
    .nullable(),
  cloudReadiness: z.number().int().min(0).max(100).optional().nullable(),
  estimatedMigrationCost: z.number().int().min(0).optional().nullable(),
  modernisationNotes: z.string().max(10000).optional().nullable(),
  riskScore: z.number().int().min(0).max(100).optional().nullable(),
});

export const applicationRoutes = new Hono<{ Variables: AuthVariables }>();
applicationRoutes.use("*", requireAuth);

applicationRoutes.get("/", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const q = c.req.query("q")?.trim();
  const criticality = c.req.query("criticality");
  const page = Math.max(1, Number(c.req.query("page") || 1));
  const pageSize = Math.min(100, Math.max(1, Number(c.req.query("pageSize") || 20)));
  const offset = (page - 1) * pageSize;

  const filters = [
    eq(applications.tenantId, auth.tenantId),
    isNull(applications.deletedAt),
  ];
  if (q) filters.push(ilike(applications.name, `%${q}%`));
  if (criticality) filters.push(eq(applications.criticality, criticality));

  const where = and(...filters);
  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(applications)
    .where(where);
  const rows = await db
    .select()
    .from(applications)
    .where(where)
    .orderBy(desc(applications.updatedAt))
    .limit(pageSize)
    .offset(offset);

  return ok(c, {
    items: rows,
    page,
    pageSize,
    total: countRow?.count ?? 0,
  });
});

applicationRoutes.get("/:id", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const row = await db.query.applications.findFirst({
    where: and(
      eq(applications.id, c.req.param("id")),
      eq(applications.tenantId, auth.tenantId),
      isNull(applications.deletedAt),
    ),
  });
  if (!row) return fail(c, 404, "not_found", "Application not found");
  return ok(c, row);
});

applicationRoutes.post("/", async (c) => {
  const auth = c.get("auth");
  const parsed = upsertSchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return fail(c, 400, "validation_error", "Invalid application", parsed.error.flatten());
  }
  const db = getDb();
  const [row] = await db
    .insert(applications)
    .values({
      tenantId: auth.tenantId,
      ...parsed.data,
      techStack: parsed.data.techStack ?? {},
      languages: parsed.data.languages ?? [],
      frameworks: parsed.data.frameworks ?? [],
      unsupportedTech: parsed.data.unsupportedTech ?? [],
      eolTech: parsed.data.eolTech ?? [],
    })
    .returning();

  await writeAudit({
    tenantId: auth.tenantId,
    actorUserId: auth.sub,
    action: "applications.create",
    resourceType: "application",
    resourceId: row.id,
    detail: { name: row.name },
  });

  return ok(c, row, 201);
});

applicationRoutes.patch("/:id", async (c) => {
  const auth = c.get("auth");
  const parsed = upsertSchema.partial().safeParse(await c.req.json());
  if (!parsed.success) {
    return fail(c, 400, "validation_error", "Invalid application", parsed.error.flatten());
  }
  const db = getDb();
  const existing = await db.query.applications.findFirst({
    where: and(
      eq(applications.id, c.req.param("id")),
      eq(applications.tenantId, auth.tenantId),
      isNull(applications.deletedAt),
    ),
  });
  if (!existing) return fail(c, 404, "not_found", "Application not found");

  const [row] = await db
    .update(applications)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(
      and(
        eq(applications.id, existing.id),
        eq(applications.tenantId, auth.tenantId),
      ),
    )
    .returning();

  await writeAudit({
    tenantId: auth.tenantId,
    actorUserId: auth.sub,
    action: "applications.update",
    resourceType: "application",
    resourceId: row.id,
  });

  return ok(c, row);
});

applicationRoutes.delete("/:id", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const existing = await db.query.applications.findFirst({
    where: and(
      eq(applications.id, c.req.param("id")),
      eq(applications.tenantId, auth.tenantId),
      isNull(applications.deletedAt),
    ),
  });
  if (!existing) return fail(c, 404, "not_found", "Application not found");

  await db
    .update(applications)
    .set({ deletedAt: new Date(), status: "deleted", updatedAt: new Date() })
    .where(
      and(
        eq(applications.id, existing.id),
        eq(applications.tenantId, auth.tenantId),
      ),
    );

  await writeAudit({
    tenantId: auth.tenantId,
    actorUserId: auth.sub,
    action: "applications.delete",
    resourceType: "application",
    resourceId: existing.id,
  });

  return ok(c, { deleted: true });
});
