/** HTTP layer: authorisation and validation only. */
import { Hono, type Context } from "hono";
import { z } from "zod";
import { fail, ok } from "../../lib/http.js";
import { requireAuth, requireRoles, type AuthVariables } from "../../middleware/auth.js";
import * as frameworks from "./framework-service.js";
import { registerRoutes } from "./register-routes.js";
import {
  adoptionSchema,
  aiSystemCreateSchema,
  aiSystemUpdateSchema,
  listQuerySchema,
  orgProfileSchema,
} from "./schemas.js";
import * as service from "./service.js";

type Env = { Variables: AuthVariables };

/** tenant_admin and platform_super_admin are always allowed by requireRoles. */
const canEditInventory = requireRoles("ai_governance_officer", "risk_officer");
const canEditOrg = requireRoles("ai_governance_officer");
const canAdopt = requireRoles("ai_governance_officer");

const actorOf = (c: Context<Env>): service.Actor => {
  const auth = c.get("auth");
  return { tenantId: auth.tenantId, userId: auth.sub };
};

const readJson = (c: Context<Env>) => c.req.json().catch(() => null);

const isId = (value: string) => z.uuid().safeParse(value).success;

export const governanceBuilderRoutes = new Hono<Env>();
governanceBuilderRoutes.use("*", requireAuth);

governanceBuilderRoutes.get("/organisation", async (c) =>
  ok(c, { profile: await service.getOrgProfile(actorOf(c)) }),
);

governanceBuilderRoutes.patch("/organisation", canEditOrg, async (c) => {
  const parsed = orgProfileSchema.safeParse(await readJson(c));
  if (!parsed.success) {
    return fail(c, 400, "validation_error", "Invalid organisation profile", z.flattenError(parsed.error));
  }
  return ok(c, { profile: await service.saveOrgProfile(actorOf(c), parsed.data) });
});

governanceBuilderRoutes.get("/members", canEditInventory, async (c) =>
  ok(c, { items: await service.listMembers(actorOf(c)) }),
);

governanceBuilderRoutes.get("/ai-systems", async (c) => {
  const parsed = listQuerySchema.safeParse(c.req.query());
  if (!parsed.success) return fail(c, 400, "validation_error", "Invalid query");
  return ok(c, await service.listAiSystems(actorOf(c), parsed.data));
});

governanceBuilderRoutes.get("/ai-systems/:id", async (c) => {
  const id = c.req.param("id");
  const system = isId(id) ? await service.getAiSystem(actorOf(c), id) : null;
  return system ? ok(c, system) : fail(c, 404, "not_found", "AI system not found");
});

governanceBuilderRoutes.post("/ai-systems", canEditInventory, async (c) => {
  const parsed = aiSystemCreateSchema.safeParse(await readJson(c));
  if (!parsed.success) {
    return fail(c, 400, "validation_error", "Invalid AI system", z.flattenError(parsed.error));
  }
  try {
    return ok(c, await service.createAiSystem(actorOf(c), parsed.data), 201);
  } catch (error) {
    if (error instanceof service.InvalidReferenceError) {
      return fail(c, 400, "invalid_reference", error.message);
    }
    throw error;
  }
});

governanceBuilderRoutes.patch("/ai-systems/:id", canEditInventory, async (c) => {
  const id = c.req.param("id");
  if (!isId(id)) return fail(c, 404, "not_found", "AI system not found");
  const parsed = aiSystemUpdateSchema.safeParse(await readJson(c));
  if (!parsed.success) {
    return fail(c, 400, "validation_error", "Invalid AI system", z.flattenError(parsed.error));
  }
  try {
    const system = await service.updateAiSystem(actorOf(c), id, parsed.data);
    return system ? ok(c, system) : fail(c, 404, "not_found", "AI system not found");
  } catch (error) {
    if (error instanceof service.InvalidReferenceError) {
      return fail(c, 400, "invalid_reference", error.message);
    }
    throw error;
  }
});

governanceBuilderRoutes.get("/frameworks", async (c) =>
  ok(c, { items: await frameworks.listFrameworks(actorOf(c)) }),
);

governanceBuilderRoutes.get("/frameworks/:id", async (c) => {
  const framework = await frameworks.getFramework(actorOf(c), c.req.param("id"));
  return framework ? ok(c, framework) : fail(c, 404, "not_found", "Framework not found");
});

governanceBuilderRoutes.post("/frameworks/:id/adoption", canAdopt, async (c) => {
  const parsed = adoptionSchema.safeParse(await readJson(c));
  if (!parsed.success) return fail(c, 400, "validation_error", "Invalid adoption");
  try {
    const adoption = await frameworks.adoptFramework(
      actorOf(c),
      c.req.param("id"),
      parsed.data.applicabilityNote || null,
    );
    return adoption ? ok(c, { adoption }) : fail(c, 404, "not_found", "Framework not found");
  } catch (error) {
    if (error instanceof frameworks.DraftFrameworkError) {
      return fail(c, 400, "draft_framework", error.message);
    }
    throw error;
  }
});

governanceBuilderRoutes.delete("/frameworks/:id/adoption", canAdopt, async (c) =>
  (await frameworks.removeAdoption(actorOf(c), c.req.param("id")))
    ? ok(c, { removed: true })
    : fail(c, 404, "not_found", "Framework is not adopted"),
);

governanceBuilderRoutes.route("/", registerRoutes);
