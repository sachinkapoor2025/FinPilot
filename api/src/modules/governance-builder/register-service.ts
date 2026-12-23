/** Business rules for risks, policies, controls and evidence. */
import { createHash, randomUUID } from "node:crypto";
import { govControls, govRisks } from "@finpilot/db";
import { writeAudit } from "../../lib/audit.js";
import type { FileStorage } from "../../lib/storage/index.js";
import { findFramework } from "./framework-catalog.js";
import { listAdoptions } from "./framework-repository.js";
import { draftPolicy } from "./policy-templates.js";
import * as repo from "./register-repository.js";
import type {
  ControlCreate, ControlUpdate, EvidenceCreate, EvidenceUpdate, PolicyType, PolicyUpdate, RiskCreate, RiskUpdate,
} from "./register-schemas.js";
import { isTenantUser } from "./repository.js";
import { DEFAULT_SCORING, scoreRisk, type ScoringConfig } from "./risk-scoring.js";
import { EVIDENCE_REVIEWERS, hasOtherApprover } from "./second-person.js";
import type { Actor } from "./service.js";

export class RuleError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
  }
}

const audit = (actor: Actor, action: string, resourceType: string, resourceId: string, detail?: Record<string, unknown>) =>
  writeAudit({ tenantId: actor.tenantId, actorUserId: actor.userId, action, resourceType, resourceId, detail });

async function assertOwner(actor: Actor, ownerUserId?: string | null) {
  if (ownerUserId && !(await isTenantUser(actor.tenantId, ownerUserId))) {
    throw new RuleError("invalid_reference", "Owner is not a member of this organisation");
  }
}

async function assertSystems(actor: Actor, ids: string[]) {
  const unique = [...new Set(ids)];
  if (unique.length && (await repo.countAiSystems(actor.tenantId, unique)) !== unique.length) {
    throw new RuleError("invalid_reference", "AI system does not exist in this organisation");
  }
}

async function assertControls(actor: Actor, ids: string[]) {
  if (!ids.length) return;
  const known = new Set((await repo.listControls(actor.tenantId)).map((c) => c.id));
  if (ids.some((id) => !known.has(id))) {
    throw new RuleError("invalid_reference", "Control does not exist in this organisation");
  }
}

// ---- Risks

export async function getScoring(actor: Actor): Promise<ScoringConfig> {
  const row = await repo.findScoring(actor.tenantId);
  return row ? (row.config as ScoringConfig) : DEFAULT_SCORING;
}

export async function saveScoring(actor: Actor, config: ScoringConfig) {
  const previous = await getScoring(actor);
  await repo.saveScoring(actor.tenantId, config);
  await audit(actor, "governance.risk_scoring.update", "risk_scoring", actor.tenantId, { from: previous, to: config });
  return config;
}

export async function listRisks(actor: Actor) {
  const [risks, controls, scoring] = await Promise.all([
    repo.listRisks(actor.tenantId),
    repo.listControls(actor.tenantId),
    getScoring(actor),
  ]);
  const implemented = new Set(controls.filter((c) => c.status === "implemented").map((c) => c.id));
  return risks.map((r) => ({
    ...r,
    ...scoreRisk(r, scoring),
    /** False when a reduction is claimed without a linked, evidenced control. */
    effectivenessSupported: r.controlEffectiveness === "none" || r.controlIds.some((id) => implemented.has(id)),
  }));
}

async function assertRisk(actor: Actor, input: RiskUpdate) {
  await assertOwner(actor, input.ownerUserId);
  if (input.aiSystemId) await assertSystems(actor, [input.aiSystemId]);
  await assertControls(actor, input.controlIds ?? []);
}

export async function createRisk(actor: Actor, input: RiskCreate) {
  await assertRisk(actor, input);
  const code = await repo.nextCode(govRisks, actor.tenantId, "R");
  const row = await repo.insertRisk({ ...input, tenantId: actor.tenantId, code });
  await audit(actor, "governance.risk.create", "risk", row.id, { code });
  return row;
}

export async function updateRisk(actor: Actor, id: string, input: RiskUpdate) {
  if (!(await repo.findRisk(actor.tenantId, id))) return null;
  await assertRisk(actor, input);
  const row = await repo.updateRisk(actor.tenantId, id, input);
  await audit(actor, "governance.risk.update", "risk", id, { changes: input });
  return row;
}

// ---- Controls

function assertMappings(mappings: ControlCreate["mappings"]) {
  for (const m of mappings ?? []) {
    const framework = findFramework(m.frameworkId);
    const known = framework && [...framework.categories, ...framework.requirements].some((x) => x.ref === m.ref);
    if (!known) throw new RuleError("invalid_mapping", `Unknown framework reference: ${m.frameworkId} ${m.ref}`);
  }
}

const hasAcceptedEvidence = async (actor: Actor, controlId: string) =>
  (await repo.listEvidence(actor.tenantId)).some((e) => e.status === "accepted" && e.controlIds.includes(controlId));

async function assertControl(actor: Actor, input: ControlUpdate, id: string | null) {
  await assertOwner(actor, input.ownerUserId);
  await assertSystems(actor, input.aiSystemIds ?? []);
  assertMappings(input.mappings);
  if (input.status === "implemented" && !(id && (await hasAcceptedEvidence(actor, id)))) {
    throw new RuleError("evidence_required", "A control needs accepted evidence before it can be marked implemented");
  }
}

export const listControls = (actor: Actor) => repo.listControls(actor.tenantId);

export async function createControl(actor: Actor, input: ControlCreate, sourceRef?: string) {
  await assertControl(actor, input, null);
  const code = await repo.nextCode(govControls, actor.tenantId, "C");
  const row = await repo.insertControl({ ...input, tenantId: actor.tenantId, code, sourceRef });
  await audit(actor, "governance.control.create", "control", row.id, { code, sourceRef: sourceRef ?? null });
  return row;
}

export async function updateControl(actor: Actor, id: string, input: ControlUpdate) {
  const before = await repo.findControl(actor.tenantId, id);
  if (!before) return null;
  await assertControl(actor, input, id);
  const row = await repo.updateControl(actor.tenantId, id, input);
  await audit(actor, "governance.control.update", "control", id, {
    status: { from: before.status, to: row.status },
    fields: Object.keys(input),
  });
  return row;
}

/** Proposes one not-started control per FinPilot recommendation of an adopted framework. */
export async function proposeControls(actor: Actor, frameworkId: string) {
  const framework = findFramework(frameworkId);
  const adopted = (await listAdoptions(actor.tenantId)).some((a) => a.frameworkId === frameworkId);
  if (!framework || !adopted) throw new RuleError("not_adopted", "Adopt this framework version first");
  const existing = new Set((await repo.listControls(actor.tenantId)).map((c) => c.sourceRef));
  let created = 0;
  for (const rec of framework.recommendations.filter((r) => !existing.has(r.id))) {
    await createControl(
      actor,
      { name: rec.title, description: rec.text, mappings: rec.refs.map((ref) => ({ frameworkId, ref })) },
      rec.id,
    );
    created++;
  }
  return { created };
}

// ---- Policies

export const listPolicies = (actor: Actor) => repo.listPolicies(actor.tenantId);

export async function getPolicy(actor: Actor, id: string) {
  const policy = await repo.findPolicy(actor.tenantId, id);
  if (!policy) return null;
  return { ...policy, versions: await repo.listPolicyVersions(actor.tenantId, id) };
}

export async function createPolicy(actor: Actor, type: PolicyType) {
  if ((await repo.listPolicies(actor.tenantId)).some((p) => p.type === type)) {
    throw new RuleError("policy_exists", "A policy of this type already exists");
  }
  const draft = draftPolicy(type, await repo.tenantName(actor.tenantId));
  const row = await repo.writePolicy(actor.tenantId, actor.userId, null, { type, ...draft });
  await audit(actor, "governance.policy.create", "policy", row.id, { type });
  return row;
}

export async function updatePolicy(actor: Actor, id: string, input: PolicyUpdate) {
  const before = await repo.findPolicy(actor.tenantId, id);
  if (!before) return null;
  if (before.status === "archived") throw new RuleError("archived", "Restore the policy before editing it");
  await assertOwner(actor, input.ownerUserId);
  // Any edit needs fresh approval. The published version stays on record.
  const row = await repo.writePolicy(actor.tenantId, actor.userId, id, {
    ...input,
    sections: { ...before.sections, ...(input.sections as Record<string, string> | undefined) },
    version: before.version + 1,
    status: "draft",
  });
  await audit(actor, "governance.policy.update", "policy", id, { version: row.version, fields: Object.keys(input) });
  return row;
}

// ---- Evidence

export async function listEvidence(actor: Actor) {
  const [items, files] = await Promise.all([repo.listEvidence(actor.tenantId), repo.listEvidenceFiles(actor.tenantId)]);
  return items.map((e) => ({
    ...e,
    files: files
      .filter((f) => f.evidenceId === e.id)
      .map(({ version, fileName, sizeBytes, sha256, createdAt }) => ({ version, fileName, sizeBytes, sha256, createdAt })),
  }));
}

/** Implemented controls that lost their accepted evidence drop back to needs_improvement. */
async function recheckControls(actor: Actor, controlIds: string[]) {
  for (const id of new Set(controlIds)) {
    const control = await repo.findControl(actor.tenantId, id);
    if (control?.status !== "implemented" || (await hasAcceptedEvidence(actor, id))) continue;
    await repo.updateControl(actor.tenantId, id, { status: "needs_improvement" });
    await audit(actor, "governance.control.evidence_lost", "control", id, { to: "needs_improvement" });
  }
}

export type Upload = { fileName: string; contentType: string; data: Uint8Array };

async function storeFile(actor: Actor, storage: FileStorage, evidenceId: string, version: number, upload: Upload) {
  const storageKey = `${actor.tenantId}/${randomUUID()}`;
  const sha256 = createHash("sha256").update(upload.data).digest("hex");
  await storage.put(storageKey, upload.data);
  await repo.insertEvidenceFile({
    tenantId: actor.tenantId, evidenceId, version, storageKey, sha256,
    fileName: upload.fileName, contentType: upload.contentType, sizeBytes: upload.data.length,
    uploadedByUserId: actor.userId,
  });
  return sha256;
}

export async function createEvidence(actor: Actor, storage: FileStorage, input: EvidenceCreate, upload: Upload) {
  await assertOwner(actor, input.ownerUserId);
  await assertControls(actor, input.controlIds ?? []);
  const row = await repo.insertEvidence({ ...input, tenantId: actor.tenantId });
  const sha256 = await storeFile(actor, storage, row.id, 1, upload);
  await audit(actor, "governance.evidence.upload", "evidence", row.id, { version: 1, sha256 });
  return row;
}

/** A new file version must be reviewed again. */
export async function addEvidenceVersion(actor: Actor, storage: FileStorage, id: string, upload: Upload) {
  const before = await repo.findEvidence(actor.tenantId, id);
  if (!before) return null;
  const version = before.currentVersion + 1;
  const sha256 = await storeFile(actor, storage, id, version, upload);
  const row = await repo.updateEvidence(actor.tenantId, id, {
    currentVersion: version, status: "submitted", reviewedByUserId: null,
  });
  await audit(actor, "governance.evidence.new_version", "evidence", id, { version, sha256 });
  await recheckControls(actor, before.controlIds);
  return row;
}

export async function updateEvidence(actor: Actor, id: string, input: EvidenceUpdate) {
  const before = await repo.findEvidence(actor.tenantId, id);
  if (!before) return null;
  await assertOwner(actor, input.ownerUserId);
  await assertControls(actor, input.controlIds ?? []);
  const file = await repo.findEvidenceFile(actor.tenantId, id, before.currentVersion);
  const ownUpload = file?.uploadedByUserId === actor.userId;
  const blocked = ownUpload && (await hasOtherApprover(actor.tenantId, [actor.userId], EVIDENCE_REVIEWERS));
  const accepting = input.status === "accepted" && before.status !== "accepted";
  if (accepting && blocked) {
    throw new RuleError("second_person_required", "Someone else must accept evidence you uploaded");
  }
  // Attaching accepted evidence to more controls is a new claim, so it needs review again.
  const relinked = before.status === "accepted" && (input.status ?? "accepted") === "accepted" &&
    Boolean(input.controlIds?.some((c) => !before.controlIds.includes(c)));
  const status = relinked && blocked ? "submitted" : input.status;
  const reviewed = status && status !== before.status;
  const row = await repo.updateEvidence(actor.tenantId, id, {
    ...input,
    ...(status ? { status } : {}),
    ...(reviewed ? { reviewedByUserId: status === "submitted" ? null : actor.userId } : {}),
  });
  await audit(actor, "governance.evidence.update", "evidence", id, {
    status: { from: before.status, to: row.status },
    fields: Object.keys(input),
    selfApproved: Boolean(ownUpload && row.status === "accepted" && (accepting || relinked)),
  });
  await recheckControls(actor, before.controlIds);
  return row;
}

export const findEvidenceFile = (actor: Actor, id: string, version: number) =>
  repo.findEvidenceFile(actor.tenantId, id, version);
