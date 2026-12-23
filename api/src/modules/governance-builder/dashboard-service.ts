/** Dashboard counts, computed from the organisation's own records. Nothing is estimated. */
import { auditLogs, govRecommendations, users } from "@finpilot/db";
import { and, desc, eq, like } from "drizzle-orm";
import { getDb } from "../../lib/db.js";
import * as register from "./register-repository.js";
import { listRisks } from "./register-service.js";
import { listAiSystems } from "./repository.js";
import type { Actor } from "./service.js";

const ACTIVITY_ROLES = ["platform_super_admin", "tenant_admin", "auditor", "compliance_officer", "ai_governance_officer"];
export const LEVELS = ["low", "medium", "high", "critical"] as const;

async function recentActivity(actor: Actor) {
  return getDb()
    .select({
      id: auditLogs.id, action: auditLogs.action, resourceType: auditLogs.resourceType,
      createdAt: auditLogs.createdAt, actor: users.displayName,
    })
    .from(auditLogs)
    .leftJoin(users, and(eq(users.id, auditLogs.actorUserId), eq(users.tenantId, actor.tenantId)))
    .where(and(eq(auditLogs.tenantId, actor.tenantId), like(auditLogs.action, "governance.%")))
    .orderBy(desc(auditLogs.createdAt))
    .limit(10);
}

export async function getDashboard(actor: Actor, roles: string[]) {
  const [systems, risks, controls, policies, evidence, pending] = await Promise.all([
    listAiSystems(actor.tenantId, { limit: 1, offset: 0 }),
    listRisks(actor),
    register.listControls(actor.tenantId),
    register.listPolicies(actor.tenantId),
    register.listEvidence(actor.tenantId),
    getDb()
      .select({ assessmentId: govRecommendations.assessmentId })
      .from(govRecommendations)
      .where(and(eq(govRecommendations.tenantId, actor.tenantId), eq(govRecommendations.status, "pending"))),
  ]);

  const open = risks.filter((r) => r.status !== "closed");
  const applicable = controls.filter((c) => c.status !== "not_applicable");
  const evidenced = new Set(evidence.filter((e) => e.status === "accepted").flatMap((e) => e.controlIds));
  const approvals = {
    recommendations: pending.length,
    policiesUnderReview: policies.filter((p) => p.status === "under_review").length,
    evidenceToReview: evidence.filter((e) => e.status === "submitted").length,
  };

  return {
    aiSystems: systems.total,
    activeAssessments: new Set(pending.map((p) => p.assessmentId)).size,
    openRisks: open.length,
    highOrCriticalRisks: open.filter((r) => ["high", "critical"].includes(r.residualLevel)).length,
    risksByLevel: LEVELS.map((level) => ({ level, count: open.filter((r) => r.residualLevel === level).length })),
    totalControls: applicable.length,
    implementedControls: applicable.filter((c) => c.status === "implemented").length,
    controlsAwaitingEvidence: applicable.filter((c) => !evidenced.has(c.id)).length,
    draftPolicies: policies.filter((p) => p.status === "draft").length,
    pendingApprovals: approvals,
    recentActivity: roles.some((r) => ACTIVITY_ROLES.includes(r)) ? await recentActivity(actor) : null,
  };
}
