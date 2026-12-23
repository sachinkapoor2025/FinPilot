/**
 * Nobody approves their own work while someone else could. A single-approver
 * organisation may self-approve, and the audit trail says so.
 */
import { roles, userRoles, users } from "@finpilot/db";
import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "../../lib/db.js";

const ADMINS = ["tenant_admin", "platform_super_admin"];
export const POLICY_APPROVERS = [...ADMINS, "ai_governance_officer"];
export const EVIDENCE_REVIEWERS = [...ADMINS, "ai_governance_officer", "risk_officer"];

export async function hasOtherApprover(tenantId: string, authors: Array<string | null>, roleKeys: string[]) {
  const rows = await getDb()
    .select({ id: users.id })
    .from(users)
    .innerJoin(userRoles, eq(userRoles.userId, users.id))
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(and(eq(users.tenantId, tenantId), eq(users.status, "active"), inArray(roles.key, roleKeys)));
  return rows.some((r) => !authors.includes(r.id));
}
