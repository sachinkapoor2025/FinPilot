import { permissions, rolePermissions, roles, userRoles } from "@finpilot/db";
import { and, eq, isNull, or } from "drizzle-orm";
import type { Db } from "@finpilot/db";

export const SYSTEM_ROLES = [
  { key: "platform_super_admin", name: "Platform Super Admin" },
  { key: "tenant_admin", name: "Tenant Admin" },
  { key: "cio", name: "CIO" },
  { key: "cto", name: "CTO" },
  { key: "ciso", name: "CISO" },
  { key: "cro", name: "CRO" },
  { key: "compliance_officer", name: "Compliance Officer" },
  { key: "risk_officer", name: "Risk Manager" },
  { key: "auditor", name: "Auditor" },
  { key: "security_analyst", name: "Security Analyst" },
  { key: "application_owner", name: "Application Owner" },
  { key: "infrastructure_engineer", name: "Infrastructure Engineer" },
  { key: "operations_analyst", name: "Operations Analyst" },
  { key: "ai_governance_officer", name: "AI Governance Officer" },
  { key: "readonly", name: "Read-only User" },
] as const;

export const SYSTEM_PERMISSIONS = [
  "tenant:read",
  "tenant:admin",
  "users:read",
  "users:write",
  "applications:read",
  "applications:write",
  "applications:export",
  "audit:read",
  "dashboard:read",
] as const;

export async function ensureSystemCatalog(db: Db, tenantId: string) {
  for (const key of SYSTEM_PERMISSIONS) {
    await db
      .insert(permissions)
      .values({ key, description: key })
      .onConflictDoNothing({ target: permissions.key });
  }

  for (const role of SYSTEM_ROLES) {
    await db
      .insert(roles)
      .values({
        tenantId,
        key: role.key,
        name: role.name,
        isSystem: true,
        description: role.name,
      })
      .onConflictDoNothing({ target: [roles.tenantId, roles.key] });
  }

  const adminRole = await db.query.roles.findFirst({
    where: and(eq(roles.tenantId, tenantId), eq(roles.key, "tenant_admin")),
  });
  if (!adminRole) return null;

  const allPerms = await db.select().from(permissions);
  for (const perm of allPerms) {
    await db
      .insert(rolePermissions)
      .values({ roleId: adminRole.id, permissionId: perm.id })
      .onConflictDoNothing();
  }

  return adminRole;
}

export async function assignRole(db: Db, userId: string, roleId: string) {
  await db.insert(userRoles).values({ userId, roleId }).onConflictDoNothing();
}

export async function getUserRoleKeys(db: Db, userId: string, tenantId: string) {
  const rows = await db
    .select({ key: roles.key })
    .from(userRoles)
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .where(
      and(
        eq(userRoles.userId, userId),
        or(eq(roles.tenantId, tenantId), isNull(roles.tenantId)),
      ),
    );
  return rows.map((r) => r.key);
}
