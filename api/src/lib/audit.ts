import { auditLogs } from "@finpilot/db";
import { getDb } from "./db.js";

export async function writeAudit(input: {
  tenantId?: string | null;
  actorUserId?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string;
  ip?: string;
  detail?: Record<string, unknown>;
}) {
  const db = getDb();
  await db.insert(auditLogs).values({
    tenantId: input.tenantId ?? null,
    actorUserId: input.actorUserId ?? null,
    action: input.action,
    resourceType: input.resourceType,
    resourceId: input.resourceId,
    ip: input.ip,
    detail: input.detail ?? {},
  });
}
