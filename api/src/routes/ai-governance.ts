import { Hono } from "hono";
import { z } from "zod";
import { agentRuns, aiUseCases, tenants } from "@finpilot/db";
import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { getDb } from "../lib/db.js";
import { fail, ok } from "../lib/http.js";
import { writeAudit } from "../lib/audit.js";
import { requireAuth, requireRoles, type AuthVariables } from "../middleware/auth.js";
import { oidcConfigured } from "../lib/oidc.js";
import { aiUseCaseRoutes } from "./ai-use-cases.js";
import { aiGovCompleteRoutes } from "./ai-gov-complete.js";

export const aiGovernanceRoutes = new Hono<{ Variables: AuthVariables }>();
aiGovernanceRoutes.use("*", requireAuth);
aiGovernanceRoutes.route("/", aiUseCaseRoutes);
aiGovernanceRoutes.route("/", aiGovCompleteRoutes);

const DEFAULT_POLICY = {
  policyVersion: "finpilot-ai-gov-v1",
  suggestionOnly: true,
  noAutoSar: true,
  noAutoCreditDecision: true,
  noAutoClaimsSettlement: true,
  dualControlRequiredForHighRisk: true,
  allowedProviders: ["playbook", "openai"],
  requirePromptHash: true,
  humanAccountability: true,
};

const MODEL_INVENTORY = [
  {
    id: "finpilot-aml-playbook-v1",
    provider: "playbook",
    purpose: "AML investigation narrative assist",
    decisionBinding: false,
    autoSar: false,
    policyVersion: "finpilot-ai-gov-v1",
    useCases: ["aml_investigation"],
  },
  {
    id: "finpilot-credit-playbook-v1",
    provider: "playbook",
    purpose: "Credit memo / underwriting assist",
    decisionBinding: false,
    autoDecision: false,
    policyVersion: "finpilot-ai-gov-v1",
    useCases: ["credit_memo"],
  },
  {
    id: "finpilot-claims-playbook-v1",
    provider: "playbook",
    purpose: "Claims investigation assist",
    decisionBinding: false,
    autoDecision: false,
    policyVersion: "finpilot-ai-gov-v1",
    useCases: ["claims_investigation"],
  },
  {
    id: process.env.OPENAI_MODEL || "gpt-4o-mini",
    provider: "openai",
    purpose: "Optional narrative enrichment gateway",
    decisionBinding: false,
    enabled: Boolean(process.env.OPENAI_API_KEY?.trim()),
    policyVersion: "finpilot-ai-gov-v1",
    useCases: ["narrative_enrichment"],
  },
];

const USE_CASES = [
  {
    id: "aml_investigation",
    name: "AML investigation assist",
    suiteHint: "finance",
    binding: false,
    dualControl: true,
  },
  {
    id: "credit_memo",
    name: "Credit memo assist",
    suiteHint: "finance",
    binding: false,
    dualControl: true,
  },
  {
    id: "claims_investigation",
    name: "Claims investigation assist",
    suiteHint: "finance",
    binding: false,
    dualControl: true,
  },
  {
    id: "narrative_enrichment",
    name: "Optional LLM narrative enrichment",
    suiteHint: "ai_governance",
    binding: false,
    dualControl: false,
  },
];

function readPolicy(settings: unknown) {
  const raw =
    settings && typeof settings === "object"
      ? (settings as Record<string, unknown>)
      : {};
  const ai =
    raw.aiPolicy && typeof raw.aiPolicy === "object"
      ? (raw.aiPolicy as Record<string, unknown>)
      : {};
  return { ...DEFAULT_POLICY, ...ai };
}

aiGovernanceRoutes.get("/inventory", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const tenant = await db.query.tenants.findFirst({
    where: eq(tenants.id, auth.tenantId),
  });
  const policy = readPolicy(tenant?.settings);

  const recent = await db
    .select({
      id: agentRuns.id,
      agentKey: agentRuns.agentKey,
      modelProvider: agentRuns.modelProvider,
      modelId: agentRuns.modelId,
      status: agentRuns.status,
      createdAt: agentRuns.createdAt,
      output: agentRuns.output,
    })
    .from(agentRuns)
    .where(eq(agentRuns.tenantId, auth.tenantId))
    .orderBy(desc(agentRuns.createdAt))
    .limit(50);

  const [counts] = await db
    .select({ runs: sql<number>`count(*)::int` })
    .from(agentRuns)
    .where(eq(agentRuns.tenantId, auth.tenantId));

  const register = await db
    .select()
    .from(aiUseCases)
    .where(eq(aiUseCases.tenantId, auth.tenantId))
    .orderBy(desc(aiUseCases.updatedAt));

  return ok(c, {
    models: MODEL_INVENTORY,
    useCases: USE_CASES,
    register,
    policy,
    controls: {
      suggestionOnly: policy.suggestionOnly,
      noAutoSar: policy.noAutoSar,
      noAutoCreditDecision: policy.noAutoCreditDecision,
      noAutoClaimsSettlement: policy.noAutoClaimsSettlement,
      dualControlApprovals: policy.dualControlRequiredForHighRisk,
      promptHashRecorded: policy.requirePromptHash,
      oidcConfigured: oidcConfigured(),
      llmGatewayConfigured: Boolean(process.env.OPENAI_API_KEY?.trim()),
    },
    usage: {
      agentRuns: counts?.runs ?? 0,
      recent,
    },
    notice:
      "AI governance suite — stand-alone or with Finance. Models never bind SAR, credit, or claims decisions.",
  });
});

aiGovernanceRoutes.get("/policy", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const tenant = await db.query.tenants.findFirst({
    where: eq(tenants.id, auth.tenantId),
  });
  return ok(c, {
    policy: readPolicy(tenant?.settings),
    defaults: DEFAULT_POLICY,
  });
});

aiGovernanceRoutes.patch("/policy", requireRoles("tenant_admin"), async (c) => {
  const auth = c.get("auth");
  const parsed = z
    .object({
      suggestionOnly: z.boolean().optional(),
      noAutoSar: z.boolean().optional(),
      noAutoCreditDecision: z.boolean().optional(),
      noAutoClaimsSettlement: z.boolean().optional(),
      dualControlRequiredForHighRisk: z.boolean().optional(),
      requirePromptHash: z.boolean().optional(),
      allowedProviders: z.array(z.string()).optional(),
    })
    .safeParse(await c.req.json());
  if (!parsed.success) {
    return fail(c, 400, "validation_error", "Invalid policy patch", parsed.error.flatten());
  }

  const db = getDb();
  const tenant = await db.query.tenants.findFirst({
    where: eq(tenants.id, auth.tenantId),
  });
  if (!tenant) return fail(c, 404, "not_found", "Tenant not found");

  const prev =
    tenant.settings && typeof tenant.settings === "object"
      ? (tenant.settings as Record<string, unknown>)
      : {};
  const nextPolicy = { ...readPolicy(prev), ...parsed.data, humanAccountability: true };
  // Hard rails — cannot disable core non-binding guarantees via API
  nextPolicy.suggestionOnly = true;
  nextPolicy.noAutoSar = true;
  nextPolicy.humanAccountability = true;

  const settings = { ...prev, aiPolicy: nextPolicy };
  await db
    .update(tenants)
    .set({ settings, updatedAt: new Date() })
    .where(eq(tenants.id, tenant.id));

  await writeAudit({
    tenantId: auth.tenantId,
    actorUserId: auth.sub,
    action: "ai_governance.policy.update",
    resourceType: "tenant",
    resourceId: tenant.id,
    detail: nextPolicy as unknown as Record<string, unknown>,
  });

  return ok(c, { policy: nextPolicy });
});

aiGovernanceRoutes.get("/runs", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const modelId = c.req.query("modelId");
  const agentKey = c.req.query("agentKey");
  const page = Math.max(1, Number(c.req.query("page") || 1));
  const pageSize = Math.min(100, Math.max(1, Number(c.req.query("pageSize") || 50)));
  const offset = (page - 1) * pageSize;

  const filters = [eq(agentRuns.tenantId, auth.tenantId)];
  if (modelId) filters.push(eq(agentRuns.modelId, modelId));
  if (agentKey) filters.push(eq(agentRuns.agentKey, agentKey));
  const where = and(...filters);

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(agentRuns)
    .where(where);
  const rows = await db
    .select({
      id: agentRuns.id,
      agentKey: agentRuns.agentKey,
      agentVersion: agentRuns.agentVersion,
      modelProvider: agentRuns.modelProvider,
      modelId: agentRuns.modelId,
      status: agentRuns.status,
      output: agentRuns.output,
      createdAt: agentRuns.createdAt,
      finishedAt: agentRuns.finishedAt,
    })
    .from(agentRuns)
    .where(where)
    .orderBy(desc(agentRuns.createdAt))
    .limit(pageSize)
    .offset(offset);

  return ok(c, {
    items: rows.map((r) => ({
      ...r,
      promptHash:
        r.output && typeof r.output === "object"
          ? (r.output as { governance?: { promptHash?: string } }).governance?.promptHash
          : undefined,
    })),
    page,
    pageSize,
    total: countRow?.count ?? 0,
  });
});

aiGovernanceRoutes.get("/export", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const format = (c.req.query("format") || "json").toLowerCase();
  const now = new Date();
  const from = new Date(now.getTime() - 90 * 864e5);

  const tenant = await db.query.tenants.findFirst({
    where: eq(tenants.id, auth.tenantId),
  });
  const policy = readPolicy(tenant?.settings);

  const rows = await db
    .select()
    .from(agentRuns)
    .where(
      and(
        eq(agentRuns.tenantId, auth.tenantId),
        gte(agentRuns.createdAt, from),
        lte(agentRuns.createdAt, now),
      ),
    )
    .orderBy(desc(agentRuns.createdAt))
    .limit(2000);

  const register = await db
    .select()
    .from(aiUseCases)
    .where(eq(aiUseCases.tenantId, auth.tenantId))
    .orderBy(desc(aiUseCases.updatedAt));

  if (format === "html") {
    const bodyRows = rows
      .map((r) => {
        const gh =
          r.output && typeof r.output === "object"
            ? (r.output as { governance?: { promptHash?: string } }).governance?.promptHash
            : "";
        return `<tr><td>${esc(r.createdAt?.toISOString?.() || "")}</td><td>${esc(r.agentKey)}</td><td>${esc(r.modelProvider || "")}</td><td>${esc(r.modelId || "")}</td><td>${esc(gh || "")}</td><td>${esc(r.status)}</td></tr>`;
      })
      .join("");
    const registerRows = register
      .map(
        (u) =>
          `<tr><td>${esc(u.key)}</td><td>${esc(u.name)}</td><td>${esc(u.riskTier)}</td><td>${esc(u.status)}</td><td>${esc(u.killReason || "")}</td></tr>`,
      )
      .join("");
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>AI governance evidence</title>
<style>body{font-family:Georgia,serif;margin:2rem}table{border-collapse:collapse;width:100%;font-size:12px}
th,td{border:1px solid #ccc;padding:6px;text-align:left}th{background:#f4f4f4}
@media print{button{display:none}}</style></head><body>
<button onclick="window.print()">Print / Save as PDF</button>
<h1>AI governance evidence pack</h1>
<p>Tenant ${esc(auth.tenantId)} · ${esc(from.toISOString())} → ${esc(now.toISOString())}</p>
<h2>Policy</h2>
<pre>${esc(JSON.stringify(policy, null, 2))}</pre>
<h2>AI use-case register (${register.length})</h2>
<table><thead><tr><th>Key</th><th>Name</th><th>Risk</th><th>Status</th><th>Kill reason</th></tr></thead>
<tbody>${registerRows || "<tr><td colspan=5>No registered use cases</td></tr>"}</tbody></table>
<h2>Model inventory</h2>
<pre>${esc(JSON.stringify(MODEL_INVENTORY, null, 2))}</pre>
<h2>Agent runs (${rows.length})</h2>
<table><thead><tr><th>Time</th><th>Agent</th><th>Provider</th><th>Model</th><th>Prompt hash</th><th>Status</th></tr></thead>
<tbody>${bodyRows}</tbody></table>
<p>Suggestion-only. No auto-SAR / auto credit / auto claims. Human accountability required. Kill switch blocks runtime assists.</p>
</body></html>`;
    return c.html(html);
  }

  return ok(c, {
    exportedAt: now.toISOString(),
    from: from.toISOString(),
    to: now.toISOString(),
    policy,
    models: MODEL_INVENTORY,
    useCases: USE_CASES,
    register,
    runs: rows,
    notice: "AI governance evidence pack for exams / internal audit.",
  });
});

function esc(s: string) {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
