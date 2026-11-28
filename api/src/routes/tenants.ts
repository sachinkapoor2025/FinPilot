import { Hono } from "hono";
import { tenants } from "@finpilot/db";
import { eq } from "drizzle-orm";
import { getDb } from "../lib/db.js";
import { fail, ok } from "../lib/http.js";
import { requireAuth, type AuthVariables } from "../middleware/auth.js";

export const tenantRoutes = new Hono<{ Variables: AuthVariables }>();

tenantRoutes.use("*", requireAuth);

tenantRoutes.get("/me", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const tenant = await db.query.tenants.findFirst({
    where: eq(tenants.id, auth.tenantId),
  });
  if (!tenant) {
    return fail(c, 404, "not_found", "Tenant not found");
  }
  return ok(c, {
    id: tenant.id,
    name: tenant.name,
    slug: tenant.slug,
    status: tenant.status,
    deployMode: tenant.deployMode,
    settings: tenant.settings,
  });
});
