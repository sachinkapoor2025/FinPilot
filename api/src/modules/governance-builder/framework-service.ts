/** Which framework versions an organisation has adopted. */
import { writeAudit } from "../../lib/audit.js";
import { findFramework, loadFrameworks, type Framework } from "./framework-catalog.js";
import * as repo from "./framework-repository.js";
import type { Actor } from "./service.js";

export class DraftFrameworkError extends Error {}

type Adoption = Awaited<ReturnType<typeof repo.listAdoptions>>[number];

const adoptionView = (row: Adoption | undefined) =>
  row ? { applicabilityNote: row.applicabilityNote, adoptedAt: row.updatedAt } : null;

function summary(framework: Framework, adoption: Adoption | undefined) {
  const { categories, requirements, recommendations, ...meta } = framework;
  return {
    ...meta,
    counts: {
      categories: categories.length,
      requirements: requirements.length,
      recommendations: recommendations.length,
    },
    adoption: adoptionView(adoption),
  };
}

export async function listFrameworks(actor: Actor) {
  const adoptions = await repo.listAdoptions(actor.tenantId);
  return loadFrameworks().map((f) => summary(f, adoptions.find((a) => a.frameworkId === f.id)));
}

export async function getFramework(actor: Actor, id: string) {
  const framework = findFramework(id);
  if (!framework) return null;
  const adoptions = await repo.listAdoptions(actor.tenantId);
  return { ...framework, adoption: adoptionView(adoptions.find((a) => a.frameworkId === id)) };
}

/** One version per framework: adopting another version replaces the previous one. */
export async function adoptFramework(actor: Actor, id: string, applicabilityNote: string | null) {
  const framework = findFramework(id);
  if (!framework) return null;
  if (framework.status === "draft") {
    throw new DraftFrameworkError("Draft frameworks cannot be adopted");
  }
  const previous = (await repo.listAdoptions(actor.tenantId)).find((a) => a.frameworkKey === framework.key);
  const row = await repo.upsertAdoption({
    tenantId: actor.tenantId,
    frameworkKey: framework.key,
    frameworkId: framework.id,
    applicabilityNote,
    adoptedByUserId: actor.userId,
  });
  await writeAudit({
    tenantId: actor.tenantId,
    actorUserId: actor.userId,
    action: "governance.framework.adopt",
    resourceType: "framework",
    resourceId: framework.id,
    detail: { previousFrameworkId: previous?.frameworkId ?? null, applicabilityNote },
  });
  return adoptionView(row);
}

export async function removeAdoption(actor: Actor, id: string) {
  if (!(await repo.deleteAdoption(actor.tenantId, id))) return false;
  await writeAudit({
    tenantId: actor.tenantId,
    actorUserId: actor.userId,
    action: "governance.framework.remove",
    resourceType: "framework",
    resourceId: id,
  });
  return true;
}
