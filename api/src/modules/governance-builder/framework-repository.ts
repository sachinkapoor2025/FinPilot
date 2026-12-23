/** Database access. Every query takes the tenant id from the verified token. */
import { frameworkAdoptions } from "@finpilot/db";
import { and, eq } from "drizzle-orm";
import { getDb } from "../../lib/db.js";

export async function listAdoptions(tenantId: string) {
  return getDb().select().from(frameworkAdoptions).where(eq(frameworkAdoptions.tenantId, tenantId));
}

export async function upsertAdoption(values: typeof frameworkAdoptions.$inferInsert) {
  const [row] = await getDb()
    .insert(frameworkAdoptions)
    .values(values)
    .onConflictDoUpdate({
      target: [frameworkAdoptions.tenantId, frameworkAdoptions.frameworkKey],
      set: {
        frameworkId: values.frameworkId,
        applicabilityNote: values.applicabilityNote,
        adoptedByUserId: values.adoptedByUserId,
        updatedAt: new Date(),
      },
    })
    .returning();
  return row;
}

export async function deleteAdoption(tenantId: string, frameworkId: string) {
  const rows = await getDb()
    .delete(frameworkAdoptions)
    .where(and(eq(frameworkAdoptions.tenantId, tenantId), eq(frameworkAdoptions.frameworkId, frameworkId)))
    .returning({ id: frameworkAdoptions.id });
  return rows.length > 0;
}
