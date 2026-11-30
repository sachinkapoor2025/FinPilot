import { Hono } from "hono";
import { z } from "zod";
import { roles, tenants, users } from "@finpilot/db";
import { and, eq } from "drizzle-orm";
import { getDb } from "../lib/db.js";
import { fail, ok } from "../lib/http.js";
import { hashPassword } from "../lib/crypto.js";
import { writeAudit } from "../lib/audit.js";
import { sendInviteEmail } from "../lib/mail.js";
import {
  assignRole,
  ensureSystemCatalog,
  getUserRoleKeys,
  SYSTEM_ROLES,
} from "../services/roles.js";
import { requireAuth, requireRoles, type AuthVariables } from "../middleware/auth.js";

const inviteSchema = z.object({
  email: z.string().email(),
  displayName: z.string().min(1).max(200),
  password: z.string().min(10).max(200),
  roleKey: z
    .string()
    .default("compliance_officer")
    .refine((k) => SYSTEM_ROLES.some((r) => r.key === k), "Unknown role"),
});

export const userRoutes = new Hono<{ Variables: AuthVariables }>();
userRoutes.use("*", requireAuth);

userRoutes.get("/", requireRoles("tenant_admin"), async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      displayName: users.displayName,
      status: users.status,
      createdAt: users.createdAt,
      lastLoginAt: users.lastLoginAt,
    })
    .from(users)
    .where(eq(users.tenantId, auth.tenantId));

  const withRoles = [];
  for (const row of rows) {
    const roleKeys = await getUserRoleKeys(db, row.id, auth.tenantId);
    withRoles.push({ ...row, roles: roleKeys });
  }
  return ok(c, {
    items: withRoles,
    availableRoles: SYSTEM_ROLES.map((r) => ({ key: r.key, name: r.name })),
  });
});

userRoutes.post("/invite", requireRoles("tenant_admin"), async (c) => {
  const auth = c.get("auth");
  const parsed = inviteSchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return fail(c, 400, "validation_error", "Invalid invite", parsed.error.flatten());
  }
  const db = getDb();
  await ensureSystemCatalog(db, auth.tenantId);

  const email = parsed.data.email.toLowerCase();
  const existing = await db.query.users.findFirst({
    where: and(eq(users.tenantId, auth.tenantId), eq(users.email, email)),
  });
  if (existing) {
    return fail(c, 409, "user_exists", "User already exists in this tenant");
  }

  const role = await db.query.roles.findFirst({
    where: and(eq(roles.tenantId, auth.tenantId), eq(roles.key, parsed.data.roleKey)),
  });
  if (!role) return fail(c, 400, "validation_error", "Role not found for tenant");

  const passwordHash = await hashPassword(parsed.data.password);
  const [user] = await db
    .insert(users)
    .values({
      tenantId: auth.tenantId,
      email,
      displayName: parsed.data.displayName,
      passwordHash,
      status: "active",
    })
    .returning();

  await assignRole(db, user.id, role.id);
  const roleKeys = await getUserRoleKeys(db, user.id, auth.tenantId);

  const tenant = await db.query.tenants.findFirst({
    where: eq(tenants.id, auth.tenantId),
  });
  const mail = await sendInviteEmail({
    to: email,
    displayName: parsed.data.displayName,
    tenantSlug: tenant?.slug || auth.tenantId,
    tempPassword: parsed.data.password,
  });

  await writeAudit({
    tenantId: auth.tenantId,
    actorUserId: auth.sub,
    action: "users.invite",
    resourceType: "user",
    resourceId: user.id,
    detail: {
      email,
      roleKey: parsed.data.roleKey,
      emailSent: mail.sent,
      emailProvider: mail.provider || null,
    },
  });

  return ok(
    c,
    {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      status: user.status,
      roles: roleKeys,
      emailSent: mail.sent,
      notice: mail.sent
        ? `User created and invite emailed via ${mail.provider}.`
        : "User created. Share tenant slug + email + temporary password out of band (set RESEND_API_KEY + MAIL_FROM to email invites).",
    },
    201,
  );
});

userRoutes.get("/me", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const user = await db.query.users.findFirst({
    where: and(eq(users.id, auth.sub), eq(users.tenantId, auth.tenantId)),
  });
  if (!user) return fail(c, 404, "not_found", "User not found");
  const roleKeys = await getUserRoleKeys(db, user.id, auth.tenantId);
  return ok(c, {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    roles: roleKeys,
  });
});
