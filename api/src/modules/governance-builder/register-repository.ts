/** Database access. Every query takes the tenant id from the verified token. */
import {
  aiSystems, govControls, govEvidence, govEvidenceFiles, govPolicies, govPolicyVersions,
  govRisks, riskScoringConfigs, tenants,
} from "@finpilot/db";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "../../lib/db.js";

export type CodedTable = typeof govRisks | typeof govControls;

export async function nextCode(table: CodedTable, tenantId: string, prefix: string) {
  const rows = await getDb().select({ code: table.code }).from(table).where(eq(table.tenantId, tenantId));
  const max = rows.reduce((m, r) => Math.max(m, Number(r.code.split("-")[1]) || 0), 0);
  return `${prefix}-${String(max + 1).padStart(3, "0")}`;
}

export async function tenantName(tenantId: string) {
  const row = await getDb().query.tenants.findFirst({ where: eq(tenants.id, tenantId) });
  return row?.name ?? "The organisation";
}

export async function countAiSystems(tenantId: string, ids: string[]) {
  const rows = await getDb().select({ id: aiSystems.id }).from(aiSystems)
    .where(and(eq(aiSystems.tenantId, tenantId), inArray(aiSystems.id, ids)));
  return rows.length;
}

export const listRisks = (tenantId: string) =>
  getDb().select().from(govRisks).where(eq(govRisks.tenantId, tenantId)).orderBy(asc(govRisks.code));
export const findRisk = (tenantId: string, id: string) =>
  getDb().query.govRisks.findFirst({ where: and(eq(govRisks.id, id), eq(govRisks.tenantId, tenantId)) });
export const insertRisk = async (values: typeof govRisks.$inferInsert) =>
  (await getDb().insert(govRisks).values(values).returning())[0];
export const updateRisk = async (tenantId: string, id: string, values: Partial<typeof govRisks.$inferInsert>) =>
  (await getDb().update(govRisks).set({ ...values, updatedAt: new Date() })
    .where(and(eq(govRisks.id, id), eq(govRisks.tenantId, tenantId))).returning())[0];

export const findScoring = (tenantId: string) =>
  getDb().query.riskScoringConfigs.findFirst({ where: eq(riskScoringConfigs.tenantId, tenantId) });
export const saveScoring = (tenantId: string, config: Record<string, number>) =>
  getDb().insert(riskScoringConfigs).values({ tenantId, config })
    .onConflictDoUpdate({ target: riskScoringConfigs.tenantId, set: { config, updatedAt: new Date() } });

export const listControls = (tenantId: string) =>
  getDb().select().from(govControls).where(eq(govControls.tenantId, tenantId)).orderBy(asc(govControls.code));
export const findControl = (tenantId: string, id: string) =>
  getDb().query.govControls.findFirst({ where: and(eq(govControls.id, id), eq(govControls.tenantId, tenantId)) });
export const insertControl = async (values: typeof govControls.$inferInsert) =>
  (await getDb().insert(govControls).values(values).returning())[0];
export const updateControl = async (tenantId: string, id: string, values: Partial<typeof govControls.$inferInsert>) =>
  (await getDb().update(govControls).set({ ...values, updatedAt: new Date() })
    .where(and(eq(govControls.id, id), eq(govControls.tenantId, tenantId))).returning())[0];

export const listPolicies = (tenantId: string) =>
  getDb().select().from(govPolicies).where(eq(govPolicies.tenantId, tenantId)).orderBy(asc(govPolicies.title));
export const findPolicy = (tenantId: string, id: string) =>
  getDb().query.govPolicies.findFirst({ where: and(eq(govPolicies.id, id), eq(govPolicies.tenantId, tenantId)) });
export const listPolicyVersions = (tenantId: string, policyId: string) =>
  getDb().select().from(govPolicyVersions)
    .where(and(eq(govPolicyVersions.tenantId, tenantId), eq(govPolicyVersions.policyId, policyId)))
    .orderBy(desc(govPolicyVersions.version));

/** The policy and its immutable version snapshot are written together. */
export function writePolicy(
  tenantId: string,
  userId: string,
  id: string | null,
  values: Partial<typeof govPolicies.$inferInsert>,
) {
  return getDb().transaction(async (tx) => {
    const [row] = id
      ? await tx.update(govPolicies).set({ ...values, updatedAt: new Date() })
          .where(and(eq(govPolicies.id, id), eq(govPolicies.tenantId, tenantId))).returning()
      : await tx.insert(govPolicies).values({ ...(values as typeof govPolicies.$inferInsert), tenantId }).returning();
    const { title, sections, reviewFrequency, ownerUserId, status } = row;
    await tx.insert(govPolicyVersions).values({
      tenantId, policyId: row.id, version: row.version, createdByUserId: userId,
      snapshot: { title, sections, reviewFrequency, ownerUserId, status },
    });
    return row;
  });
}

export const listEvidence = (tenantId: string) =>
  getDb().select().from(govEvidence).where(eq(govEvidence.tenantId, tenantId)).orderBy(desc(govEvidence.createdAt));
export const findEvidence = (tenantId: string, id: string) =>
  getDb().query.govEvidence.findFirst({ where: and(eq(govEvidence.id, id), eq(govEvidence.tenantId, tenantId)) });
export const insertEvidence = async (values: typeof govEvidence.$inferInsert) =>
  (await getDb().insert(govEvidence).values(values).returning())[0];
export const updateEvidence = async (tenantId: string, id: string, values: Partial<typeof govEvidence.$inferInsert>) =>
  (await getDb().update(govEvidence).set({ ...values, updatedAt: new Date() })
    .where(and(eq(govEvidence.id, id), eq(govEvidence.tenantId, tenantId))).returning())[0];
export const listEvidenceFiles = (tenantId: string) =>
  getDb().select().from(govEvidenceFiles).where(eq(govEvidenceFiles.tenantId, tenantId))
    .orderBy(desc(govEvidenceFiles.version));
export const findEvidenceFile = (tenantId: string, evidenceId: string, version: number) =>
  getDb().query.govEvidenceFiles.findFirst({
    where: and(
      eq(govEvidenceFiles.tenantId, tenantId),
      eq(govEvidenceFiles.evidenceId, evidenceId),
      eq(govEvidenceFiles.version, version),
    ),
  });
export const insertEvidenceFile = (values: typeof govEvidenceFiles.$inferInsert) =>
  getDb().insert(govEvidenceFiles).values(values);
