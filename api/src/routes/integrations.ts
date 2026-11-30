import { Hono } from "hono";
import { z } from "zod";
import { integrations } from "@finpilot/db";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "../lib/db.js";
import { fail, ok } from "../lib/http.js";
import { writeAudit } from "../lib/audit.js";
import { requireAuth, type AuthVariables } from "../middleware/auth.js";

const CATALOG = [
  { key: "aws_readonly", name: "AWS (read-only)", category: "cloud", provider: "aws" },
  { key: "azure_readonly", name: "Azure (read-only)", category: "cloud", provider: "azure" },
  { key: "gcp_readonly", name: "GCP (read-only)", category: "cloud", provider: "gcp" },
  { key: "servicenow", name: "ServiceNow", category: "itsm", provider: "servicenow" },
  { key: "jira_sm", name: "Jira Service Management", category: "itsm", provider: "atlassian" },
  { key: "splunk", name: "Splunk", category: "security", provider: "splunk" },
  { key: "sentinel", name: "Microsoft Sentinel", category: "security", provider: "microsoft" },
  { key: "crowdstrike", name: "CrowdStrike", category: "security", provider: "crowdstrike" },
  { key: "tenable", name: "Tenable", category: "security", provider: "tenable" },
  { key: "screening", name: "Sanctions/PEP screening API", category: "financial_crime", provider: "customer" },
  { key: "csv_alert_ingest", name: "CSV / JSON alert ingest", category: "financial_crime", provider: "finpilot" },
] as const;

const upsertSchema = z.object({
  key: z.string().min(2).max(64),
  name: z.string().min(2).max(200).optional(),
  category: z.string().min(2).max(64).optional(),
  provider: z.string().min(2).max(120).optional(),
  secretRef: z.string().max(320).optional().nullable(),
  config: z.record(z.string(), z.unknown()).optional(),
});

export const integrationRoutes = new Hono<{ Variables: AuthVariables }>();
integrationRoutes.use("*", requireAuth);

integrationRoutes.get("/catalog", (c) =>
  ok(c, {
    items: CATALOG,
    notice:
      "Catalog entries are configuration boundaries. None are live-connected until credentials are validated.",
  }),
);

integrationRoutes.get("/", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const rows = await db
    .select()
    .from(integrations)
    .where(eq(integrations.tenantId, auth.tenantId))
    .orderBy(desc(integrations.updatedAt));
  return ok(c, {
    items: rows.map((r) => ({
      ...r,
      // never expose secret material — only ref
      secretConfigured: Boolean(r.secretRef),
    })),
  });
});

integrationRoutes.post("/", async (c) => {
  const auth = c.get("auth");
  const parsed = upsertSchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return fail(c, 400, "validation_error", "Invalid integration", parsed.error.flatten());
  }
  const catalog = CATALOG.find((x) => x.key === parsed.data.key);
  const db = getDb();
  const [row] = await db
    .insert(integrations)
    .values({
      tenantId: auth.tenantId,
      key: parsed.data.key,
      name: parsed.data.name || catalog?.name || parsed.data.key,
      category: parsed.data.category || catalog?.category || "general",
      provider: parsed.data.provider || catalog?.provider || "custom",
      status: "not_configured",
      secretRef: parsed.data.secretRef || null,
      config: parsed.data.config || {},
    })
    .onConflictDoUpdate({
      target: [integrations.tenantId, integrations.key],
      set: {
        name: parsed.data.name || catalog?.name || parsed.data.key,
        secretRef: parsed.data.secretRef || null,
        config: parsed.data.config || {},
        updatedAt: new Date(),
      },
    })
    .returning();

  await writeAudit({
    tenantId: auth.tenantId,
    actorUserId: auth.sub,
    action: "integrations.upsert",
    resourceType: "integration",
    resourceId: row.id,
    detail: { key: row.key, status: row.status },
  });

  return ok(c, { ...row, secretConfigured: Boolean(row.secretRef) }, 201);
});

integrationRoutes.post("/:id/test-connection", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const row = await db.query.integrations.findFirst({
    where: and(
      eq(integrations.id, c.req.param("id")),
      eq(integrations.tenantId, auth.tenantId),
    ),
  });
  if (!row) return fail(c, 404, "not_found", "Integration not found");

  // Honest behaviour: without credentials, remain pending — never fake success.
  if (!row.secretRef) {
    const [updated] = await db
      .update(integrations)
      .set({
        status: "pending_external_credentials",
        lastSyncStatus: "skipped",
        lastError: "No secretRef configured",
        updatedAt: new Date(),
      })
      .where(eq(integrations.id, row.id))
      .returning();
    return ok(c, {
      ok: false,
      status: updated.status,
      message:
        "Connection test skipped: configure secretRef (Secrets Manager ARN/name). Do not paste secrets into the API body.",
    });
  }

  const [updated] = await db
    .update(integrations)
    .set({
      status: "configured_awaiting_connector",
      lastSyncAt: new Date(),
      lastSyncStatus: "not_implemented",
      lastError:
        "Connector runtime for this provider is not implemented yet; credentials reference accepted.",
      updatedAt: new Date(),
    })
    .where(eq(integrations.id, row.id))
    .returning();

  return ok(c, {
    ok: false,
    status: updated.status,
    message:
      "Secret reference stored. Live sync is not implemented for this provider yet — status is not 'connected'.",
    lastSyncAt: updated.lastSyncAt,
  });
});
