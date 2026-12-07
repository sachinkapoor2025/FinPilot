import { createMiddleware } from "hono/factory";
import { eq } from "drizzle-orm";
import { tenants } from "@finpilot/db";
import { getDb } from "../lib/db.js";
import { fail } from "../lib/http.js";
import {
  hasPack,
  hasSuite,
  parseEntitlements,
  type Entitlements,
  type PackKey,
  type SuiteKey,
} from "../lib/entitlements.js";
import type { AuthVariables } from "./auth.js";

export type EntitlementVariables = AuthVariables & {
  entitlements: Entitlements;
};

export async function loadEntitlements(tenantId: string): Promise<Entitlements> {
  const db = getDb();
  const tenant = await db.query.tenants.findFirst({
    where: eq(tenants.id, tenantId),
  });
  return parseEntitlements(tenant?.settings);
}

export const attachEntitlements = createMiddleware<{
  Variables: EntitlementVariables;
}>(async (c, next) => {
  const auth = c.get("auth");
  const ent = await loadEntitlements(auth.tenantId);
  c.set("entitlements", ent);
  await next();
});

export function requireSuite(suite: SuiteKey) {
  return createMiddleware<{ Variables: EntitlementVariables }>(async (c, next) => {
    const auth = c.get("auth");
    const ent = c.get("entitlements") || (await loadEntitlements(auth.tenantId));
    if (!c.get("entitlements")) c.set("entitlements", ent);
    if (!hasSuite(ent, suite)) {
      return fail(
        c,
        403,
        "suite_disabled",
        `Suite "${suite}" is not enabled for this tenant`,
        { suite },
      );
    }
    await next();
  });
}

export function requirePack(pack: PackKey) {
  return createMiddleware<{ Variables: EntitlementVariables }>(async (c, next) => {
    const auth = c.get("auth");
    const ent = c.get("entitlements") || (await loadEntitlements(auth.tenantId));
    if (!c.get("entitlements")) c.set("entitlements", ent);
    if (!hasPack(ent, pack)) {
      return fail(
        c,
        403,
        "pack_disabled",
        `Pack "${pack}" is not enabled for this tenant`,
        { pack },
      );
    }
    await next();
  });
}
