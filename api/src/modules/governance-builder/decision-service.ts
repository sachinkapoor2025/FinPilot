/**
 * Human decisions on agent recommendations and the policy lifecycle.
 * Agent 1 has no path into this file: only an authenticated person can call it.
 */
import { govAssessments, govPolicies, govRecommendations } from "@finpilot/db";
import { and, eq } from "drizzle-orm";
import { writeAudit } from "../../lib/audit.js";
import { getDb } from "../../lib/db.js";
import * as repo from "./register-repository.js";
import { createControl, createPolicy, createRisk, RuleError, updateControl } from "./register-service.js";
import type { PolicyType } from "./register-schemas.js";
import { hasOtherApprover, POLICY_APPROVERS } from "./second-person.js";
import type { Actor } from "./service.js";

type Recommendation = typeof govRecommendations.$inferSelect;
type Applied = { resultType: string | null; resultId: string | null; created: boolean };

/** Turns an approved recommendation into a register record, reusing an equivalent one if present. */
async function apply(actor: Actor, rec: Recommendation, aiSystemId: string): Promise<Applied> {
  const payload = rec.payload as Record<string, any>;
  if (rec.kind === "risk") {
    const same = (await repo.listRisks(actor.tenantId)).find(
      (r) => r.aiSystemId === aiSystemId && r.status !== "closed" && r.category === payload.category &&
        (rec.basis === "rule" || r.description === payload.description),
    );
    if (same) return { resultType: "risk", resultId: same.id, created: false };
    const row = await createRisk(actor, {
      aiSystemId, category: payload.category, description: payload.description,
      likelihood: payload.likelihood, impact: payload.impact,
    });
    return { resultType: "risk", resultId: row.id, created: true };
  }
  if (rec.kind === "control") {
    const [mapping] = payload.mappings as Array<{ frameworkId: string; ref: string }>;
    const same = (await repo.listControls(actor.tenantId)).find(
      (c) => c.status !== "not_applicable" &&
        c.mappings.some((m) => m.frameworkId === mapping.frameworkId && m.ref === mapping.ref),
    );
    if (same) {
      // An empty list already means "all systems".
      if (same.aiSystemIds.length && !same.aiSystemIds.includes(aiSystemId)) {
        await updateControl(actor, same.id, { aiSystemIds: [...same.aiSystemIds, aiSystemId] });
      }
      return { resultType: "control", resultId: same.id, created: false };
    }
    const row = await createControl(actor, {
      name: String(payload.name).slice(0, 200),
      description: payload.description,
      mappings: payload.mappings,
      evidenceRequirements: (payload.evidenceRequirements as string[]).map((e) => e.slice(0, 500)),
      aiSystemIds: [aiSystemId],
    });
    return { resultType: "control", resultId: row.id, created: true };
  }
  if (rec.kind === "policy") {
    const same = (await repo.listPolicies(actor.tenantId)).find((p) => p.type === payload.type);
    if (same) return { resultType: "policy", resultId: same.id, created: false };
    const row = await createPolicy(actor, payload.type as PolicyType);
    return { resultType: "policy", resultId: row.id, created: true };
  }
  // "information": approving only acknowledges the gap.
  return { resultType: null, resultId: null, created: false };
}

export async function decide(
  actor: Actor,
  roles: string[],
  ids: string[],
  decision: "approved" | "rejected",
  note: string | null,
) {
  const db = getDb();
  const mayDecidePolicy = roles.some((r) => ["platform_super_admin", "tenant_admin", "ai_governance_officer"].includes(r));
  const summary = { decided: 0, created: 0, skipped: 0 };

  for (const id of new Set(ids)) {
    const mine = and(eq(govRecommendations.id, id), eq(govRecommendations.tenantId, actor.tenantId));
    const found = await db.query.govRecommendations.findFirst({ where: mine });
    if (!found) throw new RuleError("invalid_reference", "Recommendation does not exist in this organisation");
    if (found.kind === "policy" && !mayDecidePolicy) {
      throw new RuleError("forbidden_kind", "Only a Governance Manager or admin can decide policy recommendations");
    }
    // Claim first so two reviewers cannot apply the same recommendation twice.
    const [claimed] = await db.update(govRecommendations)
      .set({ status: decision, decidedByUserId: actor.userId, decidedAt: new Date(), decisionNote: note, updatedAt: new Date() })
      .where(and(mine, eq(govRecommendations.status, "pending")))
      .returning();
    if (!claimed) {
      summary.skipped++;
      continue;
    }
    let applied: Applied = { resultType: null, resultId: null, created: false };
    if (decision === "approved") {
      try {
        const assessment = await db.query.govAssessments.findFirst({
          where: and(eq(govAssessments.id, claimed.assessmentId), eq(govAssessments.tenantId, actor.tenantId)),
        });
        applied = await apply(actor, claimed, assessment!.aiSystemId);
        await db.update(govRecommendations)
          .set({ resultType: applied.resultType, resultId: applied.resultId }).where(mine);
      } catch (error) {
        await db.update(govRecommendations)
          .set({ status: "pending", decidedByUserId: null, decidedAt: null, decisionNote: null }).where(mine);
        throw error;
      }
    }
    summary.decided++;
    if (applied.created) summary.created++;
    await writeAudit({
      tenantId: actor.tenantId,
      actorUserId: actor.userId,
      action: `governance.recommendation.${decision}`,
      resourceType: "recommendation",
      resourceId: id,
      detail: { kind: claimed.kind, basis: claimed.basis, note, ...applied },
    });
  }
  return summary;
}

export const POLICY_ACTIONS = ["submit", "approve", "return", "publish", "archive", "restore"] as const;
export type PolicyAction = (typeof POLICY_ACTIONS)[number];

const TRANSITIONS: Record<PolicyAction, { from: string[]; to: string }> = {
  submit: { from: ["draft"], to: "under_review" },
  approve: { from: ["under_review"], to: "approved" },
  return: { from: ["under_review", "approved"], to: "draft" },
  publish: { from: ["approved"], to: "published" },
  archive: { from: ["draft", "published"], to: "archived" },
  restore: { from: ["archived"], to: "draft" },
};

export async function transitionPolicy(actor: Actor, id: string, action: PolicyAction, note: string | null) {
  const before = await repo.findPolicy(actor.tenantId, id);
  if (!before) return null;
  const { from, to } = TRANSITIONS[action];
  if (!from.includes(before.status)) {
    throw new RuleError("invalid_transition", `Cannot ${action} a policy that is ${before.status.replace("_", " ")}`);
  }
  let selfApproved = false;
  if (action === "approve") {
    const [latest] = await repo.listPolicyVersions(actor.tenantId, id);
    const authors = [before.submittedByUserId, latest?.createdByUserId ?? null];
    if (authors.includes(actor.userId)) {
      if (await hasOtherApprover(actor.tenantId, authors, POLICY_APPROVERS)) {
        throw new RuleError("second_person_required", "Someone else must approve a policy you wrote or submitted");
      }
      selfApproved = true;
    }
  }
  const extra =
    action === "submit" ? { submittedByUserId: actor.userId }
    : action === "approve" ? { approvedByUserId: actor.userId, approvedAt: new Date(), approvedVersion: before.version }
    : action === "publish" ? { publishedAt: new Date(), publishedVersion: before.version }
    : {};
  // Matching on status and version means nobody can approve text that changed underneath them.
  const [row] = await getDb().update(govPolicies)
    .set({ status: to, updatedAt: new Date(), ...extra })
    .where(and(
      eq(govPolicies.id, id), eq(govPolicies.tenantId, actor.tenantId),
      eq(govPolicies.status, before.status), eq(govPolicies.version, before.version),
    ))
    .returning();
  if (!row) throw new RuleError("conflict", "The policy changed. Reload and try again");
  await writeAudit({
    tenantId: actor.tenantId,
    actorUserId: actor.userId,
    action: `governance.policy.${action}`,
    resourceType: "policy",
    resourceId: id,
    detail: { from: before.status, to, version: row.version, note, selfApproved },
  });
  return row;
}
