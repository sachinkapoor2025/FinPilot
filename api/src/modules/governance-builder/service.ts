/** Business rules: cross-reference checks and audit trail. */
import { writeAudit } from "../../lib/audit.js";
import { missingInformation } from "./completeness.js";
import * as repo from "./repository.js";
import type { AiSystemCreate, AiSystemUpdate, ListQuery, OrgProfileInput } from "./schemas.js";

export type Actor = { tenantId: string; userId: string };

export class InvalidReferenceError extends Error {}

type StoredSystem = NonNullable<Awaited<ReturnType<typeof repo.findAiSystem>>>;

const present = (system: StoredSystem) => ({
  ...system,
  missingInformation: missingInformation(system),
});

/** An owner or use case from another organisation must never be attachable. */
async function assertReferences(tenantId: string, input: AiSystemUpdate) {
  if (input.ownerUserId && !(await repo.isTenantUser(tenantId, input.ownerUserId))) {
    throw new InvalidReferenceError("Owner is not a member of this organisation");
  }
  if (input.useCaseId && !(await repo.isTenantUseCase(tenantId, input.useCaseId))) {
    throw new InvalidReferenceError("Use case does not exist in this organisation");
  }
}

export async function getOrgProfile(actor: Actor) {
  return (await repo.findOrgProfile(actor.tenantId)) ?? null;
}

export async function saveOrgProfile(actor: Actor, input: OrgProfileInput) {
  const row = await repo.upsertOrgProfile(actor.tenantId, input);
  await writeAudit({
    tenantId: actor.tenantId,
    actorUserId: actor.userId,
    action: "governance.org_profile.update",
    resourceType: "org_profile",
    resourceId: row.id,
    detail: { fields: Object.keys(input) },
  });
  return row;
}

export const listMembers = (actor: Actor) => repo.listMembers(actor.tenantId);

export async function listAiSystems(actor: Actor, query: ListQuery) {
  const { items, total } = await repo.listAiSystems(actor.tenantId, query);
  return { items: items.map(present), total, limit: query.limit, offset: query.offset };
}

export async function getAiSystem(actor: Actor, id: string) {
  const row = await repo.findAiSystem(actor.tenantId, id);
  return row ? present(row) : null;
}

export async function createAiSystem(actor: Actor, input: AiSystemCreate) {
  await assertReferences(actor.tenantId, input);
  const row = await repo.insertAiSystem(actor.tenantId, actor.userId, input);
  await writeAudit({
    tenantId: actor.tenantId,
    actorUserId: actor.userId,
    action: "governance.ai_system.create",
    resourceType: "ai_system",
    resourceId: row.id,
    detail: { name: row.name, lifecycleStatus: row.lifecycleStatus },
  });
  return present(row);
}

export async function updateAiSystem(actor: Actor, id: string, input: AiSystemUpdate) {
  const before = await repo.findAiSystem(actor.tenantId, id);
  if (!before) return null;
  await assertReferences(actor.tenantId, input);
  const row = await repo.updateAiSystem(actor.tenantId, id, input);

  const changes: Record<string, { from: unknown; to: unknown }> = {};
  for (const key of Object.keys(input) as Array<keyof AiSystemUpdate>) {
    if (JSON.stringify(before[key]) !== JSON.stringify(row[key])) {
      changes[key] = { from: before[key], to: row[key] };
    }
  }
  await writeAudit({
    tenantId: actor.tenantId,
    actorUserId: actor.userId,
    action: "governance.ai_system.update",
    resourceType: "ai_system",
    resourceId: id,
    detail: { changes },
  });
  return present(row);
}
