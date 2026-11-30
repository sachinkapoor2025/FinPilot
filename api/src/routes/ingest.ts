import { Hono } from "hono";
import { z } from "zod";
import { investigationCases } from "@finpilot/db";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "../lib/db.js";
import { fail, ok } from "../lib/http.js";
import { writeAudit } from "../lib/audit.js";
import { requireAuth, requireRoles, type AuthVariables } from "../middleware/auth.js";

/**
 * CSV / JSON alert ingest → investigation cases.
 * Replaces live TM connector until credentials arrive.
 */
export const ingestRoutes = new Hono<{ Variables: AuthVariables }>();
ingestRoutes.use("*", requireAuth);

const PACKS = ["aml_kyc", "credit", "claims"] as const;

const jsonSchema = z.object({
  pack: z.enum(PACKS).default("aml_kyc"),
  alerts: z
    .array(
      z.object({
        title: z.string().min(3).max(300),
        customerRef: z.string().max(200).optional().nullable(),
        severity: z.enum(["critical", "high", "medium", "low"]).optional(),
        summary: z.string().max(8000).optional().nullable(),
        alertSource: z.string().max(120).optional().nullable(),
        signals: z.array(z.string()).optional(),
      }),
    )
    .min(1)
    .max(200),
});

function prefixFor(pack: string) {
  if (pack === "credit") return "CRD";
  if (pack === "claims") return "CLM";
  return "AML";
}

async function nextNum(tenantId: string, pack: string) {
  const db = getDb();
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(investigationCases)
    .where(
      and(eq(investigationCases.tenantId, tenantId), eq(investigationCases.pack, pack)),
    );
  return (row?.count ?? 0) + 1;
}

ingestRoutes.post("/alerts", requireRoles("tenant_admin", "compliance_officer"), async (c) => {
  const auth = c.get("auth");
  const contentType = c.req.header("content-type") || "";

  let pack: (typeof PACKS)[number] = "aml_kyc";
  let alerts: z.infer<typeof jsonSchema>["alerts"] = [];

  if (contentType.includes("text/csv") || contentType.includes("application/csv")) {
    const text = await c.req.text();
    pack = (c.req.query("pack") as (typeof PACKS)[number]) || "aml_kyc";
    if (!PACKS.includes(pack)) {
      return fail(c, 400, "validation_error", "Invalid pack");
    }
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    if (lines.length < 2) {
      return fail(c, 400, "validation_error", "CSV needs header + at least one row");
    }
    const header = lines[0].split(",").map((h) => h.trim().toLowerCase().replace(/^"|"$/g, ""));
    const idx = (name: string) => header.indexOf(name);
    for (const line of lines.slice(1)) {
      const cols = line.match(/("([^"]|"")*"|[^,]*)/g)?.map((x) =>
        x.replace(/^"|"$/g, "").replaceAll('""', '"').trim(),
      ) || [];
      const title = cols[idx("title")] || cols[0];
      if (!title) continue;
      alerts.push({
        title,
        customerRef: idx("customer_ref") >= 0 ? cols[idx("customer_ref")] : null,
        severity: (cols[idx("severity")] as "high") || "medium",
        summary: idx("summary") >= 0 ? cols[idx("summary")] : null,
        alertSource: idx("source") >= 0 ? cols[idx("source")] : "csv_ingest",
        signals: ["csv_ingest"],
      });
    }
  } else {
    const parsed = jsonSchema.safeParse(await c.req.json());
    if (!parsed.success) {
      return fail(c, 400, "validation_error", "Invalid ingest payload", parsed.error.flatten());
    }
    pack = parsed.data.pack;
    alerts = parsed.data.alerts;
  }

  if (!alerts.length) return fail(c, 400, "validation_error", "No alerts to ingest");

  const db = getDb();
  let n = await nextNum(auth.tenantId, pack);
  const created = [];
  for (const a of alerts) {
    const caseNumber = `${prefixFor(pack)}-${String(n).padStart(5, "0")}`;
    n += 1;
    const [row] = await db
      .insert(investigationCases)
      .values({
        tenantId: auth.tenantId,
        caseNumber,
        pack,
        title: a.title,
        severity: a.severity || "medium",
        alertSource: a.alertSource || "ingest",
        customerRef: a.customerRef || null,
        summary: a.summary || null,
        signals: a.signals || ["ingest"],
        facts: { ingestedAt: new Date().toISOString() },
        createdByUserId: auth.sub,
        assignedToUserId: auth.sub,
      })
      .returning();
    created.push(row);
  }

  await writeAudit({
    tenantId: auth.tenantId,
    actorUserId: auth.sub,
    action: "ingest.alerts",
    resourceType: "investigation_case",
    detail: { pack, count: created.length },
  });

  return ok(
    c,
    {
      created: created.length,
      items: created.map((r) => ({
        id: r.id,
        caseNumber: r.caseNumber,
        title: r.title,
        pack: r.pack,
      })),
      notice:
        "Alerts ingested as investigation cases. Not a live TM connector — CSV/JSON bridge until credentials.",
    },
    201,
  );
});
