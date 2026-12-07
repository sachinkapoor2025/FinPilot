import { Hono } from "hono";
import { z } from "zod";
import { tenants } from "@finpilot/db";
import { eq } from "drizzle-orm";
import { getDb } from "../lib/db.js";
import { fail, ok } from "../lib/http.js";
import { writeAudit } from "../lib/audit.js";
import {
  entitlementsPublicView,
  mergeEntitlementsPatch,
  parseEntitlements,
  type PackKey,
  type SuiteKey,
} from "../lib/entitlements.js";
import { requireAuth, requireRoles, type AuthVariables } from "../middleware/auth.js";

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
  const entitlements = parseEntitlements(tenant.settings);
  return ok(c, {
    id: tenant.id,
    name: tenant.name,
    slug: tenant.slug,
    status: tenant.status,
    deployMode: tenant.deployMode,
    settings: tenant.settings,
    entitlements: entitlementsPublicView(entitlements),
  });
});

tenantRoutes.get("/me/entitlements", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const tenant = await db.query.tenants.findFirst({
    where: eq(tenants.id, auth.tenantId),
  });
  if (!tenant) return fail(c, 404, "not_found", "Tenant not found");
  return ok(c, entitlementsPublicView(parseEntitlements(tenant.settings)));
});

const patchSchema = z.object({
  suites: z
    .object({
      finance: z.boolean().optional(),
      ai_governance: z.boolean().optional(),
    })
    .optional(),
  packs: z
    .object({
      aml_kyc: z.boolean().optional(),
      credit: z.boolean().optional(),
      claims: z.boolean().optional(),
      scans: z.boolean().optional(),
    })
    .optional(),
});

tenantRoutes.patch(
  "/me/entitlements",
  requireRoles("tenant_admin"),
  async (c) => {
    const auth = c.get("auth");
    const parsed = patchSchema.safeParse(await c.req.json());
    if (!parsed.success) {
      return fail(c, 400, "validation_error", "Invalid entitlements patch", parsed.error.flatten());
    }
    if (!parsed.data.suites && !parsed.data.packs) {
      return fail(c, 400, "validation_error", "Provide suites and/or packs");
    }

    const db = getDb();
    const tenant = await db.query.tenants.findFirst({
      where: eq(tenants.id, auth.tenantId),
    });
    if (!tenant) return fail(c, 404, "not_found", "Tenant not found");

    const current = parseEntitlements(tenant.settings);
    const next = mergeEntitlementsPatch(current, {
      suites: parsed.data.suites as Partial<Record<SuiteKey, boolean>> | undefined,
      packs: parsed.data.packs as Partial<Record<PackKey, boolean>> | undefined,
    });

    // At least one suite must remain enabled
    if (!next.suites.finance && !next.suites.ai_governance) {
      return fail(
        c,
        400,
        "validation_error",
        "Enable at least one suite (finance or ai_governance)",
      );
    }

    const prevSettings =
      tenant.settings && typeof tenant.settings === "object"
        ? (tenant.settings as Record<string, unknown>)
        : {};
    const settings = {
      ...prevSettings,
      suites: next.suites,
      packs: next.packs,
    };

    await db
      .update(tenants)
      .set({ settings, updatedAt: new Date() })
      .where(eq(tenants.id, tenant.id));

    await writeAudit({
      tenantId: auth.tenantId,
      actorUserId: auth.sub,
      action: "tenant.entitlements.update",
      resourceType: "tenant",
      resourceId: tenant.id,
      detail: { suites: next.suites, packs: next.packs },
    });

    return ok(c, entitlementsPublicView(next));
  },
);
