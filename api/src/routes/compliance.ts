import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Hono } from "hono";
import { ok, fail } from "../lib/http.js";
import { requireAuth, requireRoles, type AuthVariables } from "../middleware/auth.js";

export const complianceRoutes = new Hono<{ Variables: AuthVariables }>();
complianceRoutes.use("*", requireAuth);

function loadSoc2() {
  const candidates = [
    process.env.DATA_DIR ? join(process.env.DATA_DIR, "compliance/soc2-questionnaire.json") : "",
    join(process.cwd(), "data/compliance/soc2-questionnaire.json"),
    join(process.cwd(), "../data/compliance/soc2-questionnaire.json"),
  ].filter(Boolean);
  for (const p of candidates) {
    try {
      return JSON.parse(readFileSync(p, "utf8"));
    } catch {
      /* next */
    }
  }
  return null;
}

complianceRoutes.get(
  "/soc2-questionnaire",
  requireRoles("tenant_admin", "auditor", "compliance_officer"),
  (c) => {
    const doc = loadSoc2();
    if (!doc) return fail(c, 500, "missing_pack", "SOC2 questionnaire pack not found in DATA_DIR");
    return ok(c, doc);
  },
);
