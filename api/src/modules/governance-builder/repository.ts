/** Database access. Every query takes the tenant id from the verified token. */
import { aiSystems, aiUseCases, orgProfiles, users } from "@finpilot/db";
import { and, desc, eq, sql } from "drizzle-orm";
import { getDb } from "../../lib/db.js";
import type { AiSystemCreate, AiSystemUpdate, ListQuery, OrgProfileInput } from "./schemas.js";

export async function findOrgProfile(tenantId: string) {
  return getDb().query.orgProfiles.findFirst({ where: eq(orgProfiles.tenantId, tenantId) });
}

export async function upsertOrgProfile(tenantId: string, input: OrgProfileInput) {
  const [row] = await getDb()
    .insert(orgProfiles)
    .values({ ...input, tenantId })
    .onConflictDoUpdate({
      target: orgProfiles.tenantId,
      set: { ...input, updatedAt: new Date() },
    })
    .returning();
  return row;
}

export async function listMembers(tenantId: string) {
  return getDb()
    .select({ id: users.id, displayName: users.displayName, email: users.email })
    .from(users)
    .where(and(eq(users.tenantId, tenantId), eq(users.status, "active")));
}

export async function isTenantUser(tenantId: string, userId: string) {
  const row = await getDb().query.users.findFirst({
    where: and(eq(users.id, userId), eq(users.tenantId, tenantId)),
  });
  return Boolean(row);
}

export async function isTenantUseCase(tenantId: string, useCaseId: string) {
  const row = await getDb().query.aiUseCases.findFirst({
    where: and(eq(aiUseCases.id, useCaseId), eq(aiUseCases.tenantId, tenantId)),
  });
  return Boolean(row);
}

export async function listAiSystems(tenantId: string, query: ListQuery) {
  const where = and(
    eq(aiSystems.tenantId, tenantId),
    query.lifecycleStatus ? eq(aiSystems.lifecycleStatus, query.lifecycleStatus) : undefined,
  );
  const db = getDb();
  const items = await db
    .select()
    .from(aiSystems)
    .where(where)
    .orderBy(desc(aiSystems.updatedAt))
    .limit(query.limit)
    .offset(query.offset);
  const [count] = await db.select({ total: sql<number>`count(*)::int` }).from(aiSystems).where(where);
  return { items, total: count?.total ?? 0 };
}

export async function findAiSystem(tenantId: string, id: string) {
  return getDb().query.aiSystems.findFirst({
    where: and(eq(aiSystems.id, id), eq(aiSystems.tenantId, tenantId)),
  });
}

export async function insertAiSystem(tenantId: string, createdByUserId: string, input: AiSystemCreate) {
  const [row] = await getDb()
    .insert(aiSystems)
    .values({ ...input, tenantId, createdByUserId })
    .returning();
  return row;
}

export async function updateAiSystem(tenantId: string, id: string, input: AiSystemUpdate) {
  const [row] = await getDb()
    .update(aiSystems)
    .set({ ...input, updatedAt: new Date() })
    .where(and(eq(aiSystems.id, id), eq(aiSystems.tenantId, tenantId)))
    .returning();
  return row;
}
