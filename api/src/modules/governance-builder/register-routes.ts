/** HTTP layer for risks, policies, controls and evidence: authorisation and validation only. */
import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";
import { fail, ok } from "../../lib/http.js";
import { getFileStorage } from "../../lib/storage/index.js";
import { requireAuth, requireRoles, type AuthVariables } from "../../middleware/auth.js";
import { getDashboard } from "./dashboard-service.js";
import * as decisions from "./decision-service.js";
import * as agent from "./agent-service.js";
import * as schemas from "./register-schemas.js";
import * as service from "./register-service.js";
import { scoringConfigSchema } from "./risk-scoring.js";
import { MAX_UPLOAD_BYTES, checkUpload } from "./upload.js";

type Env = { Variables: AuthVariables };

/** tenant_admin and platform_super_admin are always allowed by requireRoles. */
const canManage = requireRoles("ai_governance_officer", "risk_officer");
const canGovern = requireRoles("ai_governance_officer");
const limitBody = bodyLimit({
  maxSize: MAX_UPLOAD_BYTES + 64 * 1024,
  onError: (c) => fail(c as Context<Env>, 413, "too_large", "File is larger than 5 MB"),
});

const actorOf = (c: Context<Env>) => ({ tenantId: c.get("auth").tenantId, userId: c.get("auth").sub });
const isId = (value: string) => z.uuid().safeParse(value).success;
const notFound = (c: Context<Env>) => fail(c, 404, "not_found", "Not found");

async function parse<T>(c: Context<Env>, schema: z.ZodType<T>, run: (input: T) => Promise<unknown>, status = 200) {
  const parsed = schema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return fail(c, 400, "validation_error", "Invalid input", z.flattenError(parsed.error));
  }
  const result = await run(parsed.data);
  return result ? ok(c, result, status) : notFound(c);
}

export const registerRoutes = new Hono<Env>();
registerRoutes.use("*", requireAuth);
registerRoutes.onError((error, c) => {
  if (error instanceof service.RuleError) return fail(c, 400, error.code, error.message);
  throw error;
});

registerRoutes.get("/risk-scoring", async (c) => ok(c, await service.getScoring(actorOf(c))));
registerRoutes.patch("/risk-scoring", canGovern, (c) =>
  parse(c, scoringConfigSchema, (input) => service.saveScoring(actorOf(c), input)),
);
registerRoutes.get("/risks", async (c) => ok(c, { items: await service.listRisks(actorOf(c)) }));
registerRoutes.post("/risks", canManage, (c) =>
  parse(c, schemas.riskCreateSchema, (input) => service.createRisk(actorOf(c), input), 201),
);
registerRoutes.patch("/risks/:id", canManage, (c) => {
  const id = c.req.param("id");
  if (!isId(id)) return notFound(c);
  return parse(c, schemas.riskUpdateSchema, (input) => service.updateRisk(actorOf(c), id, input));
});

registerRoutes.get("/controls", async (c) => ok(c, { items: await service.listControls(actorOf(c)) }));
registerRoutes.post("/controls", canManage, (c) =>
  parse(c, schemas.controlCreateSchema, (input) => service.createControl(actorOf(c), input), 201),
);
registerRoutes.post("/controls/propose", canManage, (c) =>
  parse(c, z.strictObject({ frameworkId: z.string().max(96) }), (input) =>
    service.proposeControls(actorOf(c), input.frameworkId),
  ),
);
registerRoutes.patch("/controls/:id", canManage, (c) => {
  const id = c.req.param("id");
  if (!isId(id)) return notFound(c);
  return parse(c, schemas.controlUpdateSchema, (input) => service.updateControl(actorOf(c), id, input));
});

registerRoutes.get("/policies", async (c) => ok(c, { items: await service.listPolicies(actorOf(c)) }));
registerRoutes.get("/policies/:id", async (c) => {
  const id = c.req.param("id");
  const policy = isId(id) ? await service.getPolicy(actorOf(c), id) : null;
  return policy ? ok(c, policy) : notFound(c);
});
registerRoutes.post("/policies", canGovern, (c) =>
  parse(c, schemas.policyCreateSchema, (input) => service.createPolicy(actorOf(c), input.type), 201),
);
registerRoutes.patch("/policies/:id", canGovern, (c) => {
  const id = c.req.param("id");
  if (!isId(id)) return notFound(c);
  return parse(c, schemas.policyUpdateSchema, (input) => service.updatePolicy(actorOf(c), id, input));
});

/** Reads a multipart body: a `file` part and a `meta` JSON part. */
async function readUpload(c: Context<Env>) {
  const body = await c.req.parseBody().catch(() => ({}) as Record<string, string | File>);
  const file = body.file;
  if (!(file instanceof File)) return { error: "A file is required" } as const;
  const data = new Uint8Array(await file.arrayBuffer());
  const checked = checkUpload(file.name, data);
  if ("error" in checked) return { error: checked.error } as const;
  let meta: unknown = null;
  try {
    meta = JSON.parse(String(body.meta ?? "{}"));
  } catch {
    return { error: "Invalid metadata" } as const;
  }
  return { upload: { ...checked, data }, meta } as const;
}

const noStorage = (c: Context<Env>) =>
  fail(c, 503, "storage_unavailable", "Evidence storage is not configured for this deployment");

registerRoutes.get("/evidence", async (c) => ok(c, { items: await service.listEvidence(actorOf(c)) }));

registerRoutes.post("/evidence", canManage, limitBody, async (c) => {
  const storage = getFileStorage();
  if (!storage) return noStorage(c);
  const input = await readUpload(c);
  if ("error" in input) return fail(c, 400, "invalid_file", input.error!);
  const meta = schemas.evidenceCreateSchema.safeParse(input.meta);
  if (!meta.success) return fail(c, 400, "validation_error", "Invalid evidence", z.flattenError(meta.error));
  return ok(c, await service.createEvidence(actorOf(c), storage, meta.data, input.upload), 201);
});

registerRoutes.post("/evidence/:id/files", canManage, limitBody, async (c) => {
  const storage = getFileStorage();
  if (!storage) return noStorage(c);
  const id = c.req.param("id");
  if (!isId(id)) return notFound(c);
  const input = await readUpload(c);
  if ("error" in input) return fail(c, 400, "invalid_file", input.error!);
  const row = await service.addEvidenceVersion(actorOf(c), storage, id, input.upload);
  return row ? ok(c, row, 201) : notFound(c);
});

registerRoutes.patch("/evidence/:id", canManage, (c) => {
  const id = c.req.param("id");
  if (!isId(id)) return notFound(c);
  return parse(c, schemas.evidenceUpdateSchema, (input) => service.updateEvidence(actorOf(c), id, input));
});

registerRoutes.get("/evidence/:id/files/:version", async (c) => {
  const storage = getFileStorage();
  if (!storage) return noStorage(c);
  const id = c.req.param("id");
  const version = Number(c.req.param("version"));
  const file = isId(id) && Number.isInteger(version) ? await service.findEvidenceFile(actorOf(c), id, version) : null;
  if (!file) return notFound(c);
  const data = await storage.get(file.storageKey);
  return c.body(new Uint8Array(data), 200, {
    "content-type": file.contentType,
    "content-disposition": `attachment; filename="${file.fileName}"`,
    "x-content-type-options": "nosniff",
    "cache-control": "no-store",
  });
});

registerRoutes.get("/agent/status", (c) => ok(c, agent.agentStatus()));
registerRoutes.get("/assessments", async (c) => ok(c, { items: await agent.listAssessments(actorOf(c)) }));
registerRoutes.get("/assessments/:id", async (c) => {
  const id = c.req.param("id");
  const assessment = isId(id) ? await agent.getAssessment(actorOf(c), id) : null;
  return assessment ? ok(c, assessment) : notFound(c);
});
registerRoutes.post("/assessments", canManage, (c) =>
  parse(c, z.strictObject({ aiSystemId: z.uuid(), useAi: z.boolean() }), (input) =>
    agent.runAssessment(actorOf(c), input.aiSystemId, input.useAi), 201),
);

const note = z.string().trim().max(1000).optional();

registerRoutes.post("/recommendations/decide", canManage, (c) =>
  parse(
    c,
    z.strictObject({ ids: z.array(z.uuid()).min(1).max(100), decision: z.enum(["approved", "rejected"]), note }),
    (input) => decisions.decide(actorOf(c), c.get("auth").roles, input.ids, input.decision, input.note || null),
  ),
);

registerRoutes.post("/policies/:id/transition", canGovern, (c) => {
  const id = c.req.param("id");
  if (!isId(id)) return notFound(c);
  return parse(c, z.strictObject({ action: z.enum(decisions.POLICY_ACTIONS), note }), (input) =>
    decisions.transitionPolicy(actorOf(c), id, input.action, input.note || null),
  );
});

registerRoutes.get("/dashboard", async (c) => ok(c, await getDashboard(actorOf(c), c.get("auth").roles)));
