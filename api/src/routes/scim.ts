import { Hono } from "hono";
import { z } from "zod";
import { roles, tenants, users } from "@finpilot/db";
import { and, eq } from "drizzle-orm";
import { getDb } from "../lib/db.js";
import { hashPassword } from "../lib/crypto.js";
import { assignRole, ensureSystemCatalog } from "../services/roles.js";
import { writeAudit } from "../lib/audit.js";

/**
 * Minimal SCIM 2.0 Users API for IdP provisioning.
 * Auth: Authorization: Bearer <SCIM_BEARER_TOKEN>
 * Tenant: ?tenantSlug= or header X-FinPilot-Tenant
 */
export const scimRoutes = new Hono();

function scimError(status: number, detail: string) {
  return Response.json(
    {
      schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"],
      detail,
      status: String(status),
    },
    { status },
  );
}

function authorize(c: { req: { header: (n: string) => string | undefined } }) {
  const expected = process.env.SCIM_BEARER_TOKEN?.trim();
  if (!expected) return { ok: false as const, reason: "SCIM_BEARER_TOKEN not configured" };
  const header = c.req.header("authorization") || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match || match[1] !== expected) return { ok: false as const, reason: "Unauthorized" };
  return { ok: true as const };
}

async function resolveTenant(c: {
  req: { query: (n: string) => string | undefined; header: (n: string) => string | undefined };
}) {
  const slug = (c.req.query("tenantSlug") || c.req.header("x-finpilot-tenant") || "")
    .toLowerCase()
    .trim();
  if (!slug) return null;
  const db = getDb();
  return db.query.tenants.findFirst({ where: eq(tenants.slug, slug) });
}

function toScimUser(u: typeof users.$inferSelect, rolesList: string[]) {
  return {
    schemas: ["urn:ietf:params:scim:schemas:core:2.0:User"],
    id: u.id,
    userName: u.email,
    displayName: u.displayName,
    active: u.status === "active",
    emails: [{ value: u.email, primary: true }],
    roles: rolesList.map((r) => ({ value: r, display: r, primary: false })),
    meta: {
      resourceType: "User",
      created: u.createdAt?.toISOString?.(),
      lastModified: u.updatedAt?.toISOString?.(),
    },
  };
}

scimRoutes.get("/ServiceProviderConfig", (c) => {
  return c.json({
    schemas: ["urn:ietf:params:scim:schemas:core:2.0:ServiceProviderConfig"],
    patch: { supported: true },
    bulk: { supported: false, maxOperations: 0, maxPayloadSize: 0 },
    filter: { supported: true, maxResults: 100 },
    changePassword: { supported: false },
    sort: { supported: false },
    etag: { supported: false },
    authenticationSchemes: [
      {
        type: "oauthbearertoken",
        name: "OAuth Bearer Token",
        description: "SCIM_BEARER_TOKEN",
        specUri: "http://www.rfc-editor.org/info/rfc6750",
        primary: true,
      },
    ],
  });
});

scimRoutes.get("/Users", async (c) => {
  const authz = authorize(c);
  if (!authz.ok) return scimError(authz.reason.includes("not configured") ? 503 : 401, authz.reason);
  const tenant = await resolveTenant(c);
  if (!tenant) return scimError(400, "tenantSlug query or X-FinPilot-Tenant header required");

  const db = getDb();
  const rows = await db.select().from(users).where(eq(users.tenantId, tenant.id)).limit(100);
  const resources = [];
  for (const u of rows) {
    const { getUserRoleKeys } = await import("../services/roles.js");
    const roleKeys = await getUserRoleKeys(db, u.id, tenant.id);
    resources.push(toScimUser(u, roleKeys));
  }
  return c.json({
    schemas: ["urn:ietf:params:scim:api:messages:2.0:ListResponse"],
    totalResults: resources.length,
    startIndex: 1,
    itemsPerPage: resources.length,
    Resources: resources,
  });
});

scimRoutes.post("/Users", async (c) => {
  const authz = authorize(c);
  if (!authz.ok) return scimError(authz.reason.includes("not configured") ? 503 : 401, authz.reason);
  const tenant = await resolveTenant(c);
  if (!tenant) return scimError(400, "tenantSlug query or X-FinPilot-Tenant header required");

  const body = z
    .object({
      userName: z.string().email(),
      displayName: z.string().min(1).max(200).optional(),
      active: z.boolean().optional(),
      password: z.string().min(10).optional(),
    })
    .safeParse(await c.req.json());
  if (!body.success) return scimError(400, "Invalid SCIM User");

  const db = getDb();
  await ensureSystemCatalog(db, tenant.id);
  const email = body.data.userName.toLowerCase();
  const existing = await db.query.users.findFirst({
    where: and(eq(users.tenantId, tenant.id), eq(users.email, email)),
  });
  if (existing) return scimError(409, "User already exists");

  const passwordHash = await hashPassword(
    body.data.password || `scim-${crypto.randomUUID()}-Temp1!`,
  );
  const [user] = await db
    .insert(users)
    .values({
      tenantId: tenant.id,
      email,
      displayName: body.data.displayName || email,
      passwordHash,
      status: body.data.active === false ? "disabled" : "active",
    })
    .returning();

  const officer = await db.query.roles.findFirst({
    where: and(eq(roles.tenantId, tenant.id), eq(roles.key, "compliance_officer")),
  });
  if (officer) await assignRole(db, user.id, officer.id);

  await writeAudit({
    tenantId: tenant.id,
    action: "scim.user.create",
    resourceType: "user",
    resourceId: user.id,
    detail: { email },
  });

  return c.json(toScimUser(user, officer ? ["compliance_officer"] : []), 201);
});

scimRoutes.patch("/Users/:id", async (c) => {
  const authz = authorize(c);
  if (!authz.ok) return scimError(authz.reason.includes("not configured") ? 503 : 401, authz.reason);
  const tenant = await resolveTenant(c);
  if (!tenant) return scimError(400, "tenantSlug required");

  const db = getDb();
  const user = await db.query.users.findFirst({
    where: and(eq(users.id, c.req.param("id")), eq(users.tenantId, tenant.id)),
  });
  if (!user) return scimError(404, "User not found");

  const body = (await c.req.json()) as {
    Operations?: Array<{ op: string; path?: string; value?: unknown }>;
  };
  let active = user.status === "active";
  let displayName = user.displayName;
  for (const op of body.Operations || []) {
    const path = (op.path || "").toLowerCase();
    if (path === "active" || (!op.path && typeof op.value === "object")) {
      const v =
        typeof op.value === "boolean"
          ? op.value
          : (op.value as { active?: boolean })?.active;
      if (typeof v === "boolean") active = v;
    }
    if (path === "displayname" && typeof op.value === "string") displayName = op.value;
  }

  const [updated] = await db
    .update(users)
    .set({
      status: active ? "active" : "disabled",
      displayName,
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id))
    .returning();

  await writeAudit({
    tenantId: tenant.id,
    action: "scim.user.patch",
    resourceType: "user",
    resourceId: user.id,
    detail: { active, displayName },
  });

  const { getUserRoleKeys } = await import("../services/roles.js");
  const roleKeys = await getUserRoleKeys(db, updated.id, tenant.id);
  return c.json(toScimUser(updated, roleKeys));
});
