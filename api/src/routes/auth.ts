import { Hono } from "hono";
import { z } from "zod";
import { tenants, users } from "@finpilot/db";
import { and, eq } from "drizzle-orm";
import { getDb } from "../lib/db.js";
import { fail, ok } from "../lib/http.js";
import {
  hashPassword,
  signAccessToken,
  verifyPassword,
} from "../lib/crypto.js";
import { writeAudit } from "../lib/audit.js";
import {
  assignRole,
  ensureSystemCatalog,
  getUserRoleKeys,
} from "../services/roles.js";
import { requireAuth, type AuthVariables } from "../middleware/auth.js";

const registerSchema = z.object({
  tenantName: z.string().min(2).max(200),
  tenantSlug: z
    .string()
    .min(2)
    .max(100)
    .regex(/^[a-z0-9-]+$/),
  email: z.string().email(),
  displayName: z.string().min(1).max(200),
  password: z.string().min(10).max(200),
});

const loginSchema = z.object({
  tenantSlug: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(1),
});

export const authRoutes = new Hono<{ Variables: AuthVariables }>();

authRoutes.post("/register", async (c) => {
  const parsed = registerSchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return fail(c, 400, "validation_error", "Invalid registration payload", parsed.error.flatten());
  }
  const body = parsed.data;
  const db = getDb();

  const existing = await db.query.tenants.findFirst({
    where: eq(tenants.slug, body.tenantSlug),
  });
  if (existing) {
    return fail(c, 409, "tenant_exists", "Tenant slug already registered");
  }

  const [tenant] = await db
    .insert(tenants)
    .values({
      name: body.tenantName,
      slug: body.tenantSlug,
      status: "active",
      deployMode: "saas",
    })
    .returning();

  const adminRole = await ensureSystemCatalog(db, tenant.id);
  const passwordHash = await hashPassword(body.password);
  const [user] = await db
    .insert(users)
    .values({
      tenantId: tenant.id,
      email: body.email.toLowerCase(),
      displayName: body.displayName,
      passwordHash,
      status: "active",
    })
    .returning();

  if (adminRole) {
    await assignRole(db, user.id, adminRole.id);
  }

  const roleKeys = await getUserRoleKeys(db, user.id, tenant.id);
  const token = await signAccessToken({
    sub: user.id,
    tenantId: tenant.id,
    email: user.email,
    roles: roleKeys,
  });

  await writeAudit({
    tenantId: tenant.id,
    actorUserId: user.id,
    action: "auth.register",
    resourceType: "tenant",
    resourceId: tenant.id,
    ip: c.req.header("x-forwarded-for") || undefined,
  });

  return ok(
    c,
    {
      token,
      tenant: { id: tenant.id, name: tenant.name, slug: tenant.slug },
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        roles: roleKeys,
      },
    },
    201,
  );
});

authRoutes.post("/login", async (c) => {
  const parsed = loginSchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return fail(c, 400, "validation_error", "Invalid login payload", parsed.error.flatten());
  }
  const body = parsed.data;
  const db = getDb();

  const tenant = await db.query.tenants.findFirst({
    where: eq(tenants.slug, body.tenantSlug),
  });
  if (!tenant || tenant.status !== "active") {
    return fail(c, 401, "invalid_credentials", "Invalid tenant or credentials");
  }

  const user = await db.query.users.findFirst({
    where: and(
      eq(users.tenantId, tenant.id),
      eq(users.email, body.email.toLowerCase()),
    ),
  });
  if (!user || user.status !== "active") {
    return fail(c, 401, "invalid_credentials", "Invalid tenant or credentials");
  }

  const valid = await verifyPassword(body.password, user.passwordHash);
  if (!valid) {
    return fail(c, 401, "invalid_credentials", "Invalid tenant or credentials");
  }

  await db
    .update(users)
    .set({ lastLoginAt: new Date(), updatedAt: new Date() })
    .where(eq(users.id, user.id));

  const roleKeys = await getUserRoleKeys(db, user.id, tenant.id);
  const token = await signAccessToken({
    sub: user.id,
    tenantId: tenant.id,
    email: user.email,
    roles: roleKeys,
  });

  await writeAudit({
    tenantId: tenant.id,
    actorUserId: user.id,
    action: "auth.login",
    resourceType: "user",
    resourceId: user.id,
    ip: c.req.header("x-forwarded-for") || undefined,
  });

  return ok(c, {
    token,
    tenant: { id: tenant.id, name: tenant.name, slug: tenant.slug },
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      roles: roleKeys,
    },
  });
});

authRoutes.get("/me", requireAuth, async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const user = await db.query.users.findFirst({
    where: and(eq(users.id, auth.sub), eq(users.tenantId, auth.tenantId)),
  });
  if (!user) {
    return fail(c, 404, "not_found", "User not found");
  }
  const tenant = await db.query.tenants.findFirst({
    where: eq(tenants.id, auth.tenantId),
  });
  return ok(c, {
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      roles: auth.roles,
    },
    tenant: tenant
      ? { id: tenant.id, name: tenant.name, slug: tenant.slug }
      : null,
  });
});
