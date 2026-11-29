import { Hono } from "hono";
import { z } from "zod";
import { findings } from "@finpilot/db";
import { and, desc, eq, sql } from "drizzle-orm";
import { getDb } from "../lib/db.js";
import { fail, ok } from "../lib/http.js";
import { writeAudit } from "../lib/audit.js";
import { requireAuth, type AuthVariables } from "../middleware/auth.js";

const MODULES = [
  "risk",
  "cyber",
  "cloud",
  "data",
  "ops",
  "ai_gov",
  "credit",
  "claims",
  "aml",
  "admin",
] as const;

export const findingRoutes = new Hono<{ Variables: AuthVariables }>();
findingRoutes.use("*", requireAuth);

findingRoutes.get("/", async (c) => {
  const auth = c.get("auth");
  const module = c.req.query("module");
  const status = c.req.query("status") || "open";
  const page = Math.max(1, Number(c.req.query("page") || 1));
  const pageSize = Math.min(100, Math.max(1, Number(c.req.query("pageSize") || 50)));
  const offset = (page - 1) * pageSize;

  const filters = [eq(findings.tenantId, auth.tenantId)];
  if (module) {
    if (!MODULES.includes(module as (typeof MODULES)[number])) {
      return fail(c, 400, "validation_error", "Invalid module");
    }
    filters.push(eq(findings.module, module));
  }
  if (status !== "all") filters.push(eq(findings.status, status));
  const where = and(...filters);
  const db = getDb();

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(findings)
    .where(where);
  const rows = await db
    .select()
    .from(findings)
    .where(where)
    .orderBy(desc(findings.createdAt))
    .limit(pageSize)
    .offset(offset);

  return ok(c, {
    items: rows,
    page,
    pageSize,
    total: countRow?.count ?? 0,
  });
});

findingRoutes.patch("/:id", async (c) => {
  const auth = c.get("auth");
  const parsed = z
    .object({
      status: z.enum(["open", "triaged", "accepted", "closed"]).optional(),
    })
    .safeParse(await c.req.json());
  if (!parsed.success) {
    return fail(c, 400, "validation_error", "Invalid finding update");
  }

  const db = getDb();
  const existing = await db.query.findings.findFirst({
    where: and(eq(findings.id, c.req.param("id")), eq(findings.tenantId, auth.tenantId)),
  });
  if (!existing) return fail(c, 404, "not_found", "Finding not found");

  const [row] = await db
    .update(findings)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(and(eq(findings.id, existing.id), eq(findings.tenantId, auth.tenantId)))
    .returning();

  await writeAudit({
    tenantId: auth.tenantId,
    actorUserId: auth.sub,
    action: "findings.update",
    resourceType: "finding",
    resourceId: row.id,
    detail: parsed.data,
  });

  return ok(c, row);
});
