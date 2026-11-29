import { Hono } from "hono";
import { z } from "zod";
import { applications, findings, scanRuns, scanTargets } from "@finpilot/db";
import { and, desc, eq, sql } from "drizzle-orm";
import { getDb } from "../lib/db.js";
import { fail, ok } from "../lib/http.js";
import { writeAudit } from "../lib/audit.js";
import { requireAuth, type AuthVariables } from "../middleware/auth.js";
import { runAllScanners, SCAN_DISCLAIMER } from "../services/scanners/orchestrator.js";

const startSchema = z.object({
  url: z.string().url().max(2000),
  label: z.string().max(200).optional().nullable(),
  applicationId: z.string().uuid().optional().nullable(),
});

export const scanRoutes = new Hono<{ Variables: AuthVariables }>();
scanRoutes.use("*", requireAuth);

scanRoutes.get("/", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const rows = await db
    .select({
      run: scanRuns,
      target: scanTargets,
    })
    .from(scanRuns)
    .innerJoin(scanTargets, eq(scanRuns.targetId, scanTargets.id))
    .where(eq(scanRuns.tenantId, auth.tenantId))
    .orderBy(desc(scanRuns.createdAt))
    .limit(50);

  return ok(c, {
    items: rows.map((r) => ({
      ...r.run,
      url: r.target.url,
      label: r.target.label,
    })),
    disclaimer: SCAN_DISCLAIMER,
  });
});

scanRoutes.get("/stats/summary", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const [row] = await db
    .select({
      runs: sql<number>`count(*)::int`,
    })
    .from(scanRuns)
    .where(eq(scanRuns.tenantId, auth.tenantId));
  const [f] = await db
    .select({
      openFindings: sql<number>`count(*) filter (where ${findings.status} = 'open')::int`,
    })
    .from(findings)
    .where(eq(findings.tenantId, auth.tenantId));
  return ok(c, {
    runs: row?.runs ?? 0,
    openFindings: f?.openFindings ?? 0,
    disclaimer: SCAN_DISCLAIMER,
  });
});

scanRoutes.get("/:id", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const run = await db.query.scanRuns.findFirst({
    where: and(eq(scanRuns.id, c.req.param("id")), eq(scanRuns.tenantId, auth.tenantId)),
  });
  if (!run) return fail(c, 404, "not_found", "Scan run not found");

  const target = await db.query.scanTargets.findFirst({
    where: and(eq(scanTargets.id, run.targetId), eq(scanTargets.tenantId, auth.tenantId)),
  });
  const findingRows = await db
    .select()
    .from(findings)
    .where(and(eq(findings.scanRunId, run.id), eq(findings.tenantId, auth.tenantId)))
    .orderBy(desc(findings.createdAt));

  return ok(c, {
    run,
    target,
    findings: findingRows,
    disclaimer: SCAN_DISCLAIMER,
  });
});

scanRoutes.post("/run", async (c) => {
  const auth = c.get("auth");
  const parsed = startSchema.safeParse(await c.req.json());
  if (!parsed.success) {
    return fail(c, 400, "validation_error", "Invalid scan request", parsed.error.flatten());
  }

  const db = getDb();
  if (parsed.data.applicationId) {
    const app = await db.query.applications.findFirst({
      where: and(
        eq(applications.id, parsed.data.applicationId),
        eq(applications.tenantId, auth.tenantId),
      ),
    });
    if (!app) return fail(c, 404, "not_found", "Application not found");
  }

  const [target] = await db
    .insert(scanTargets)
    .values({
      tenantId: auth.tenantId,
      url: parsed.data.url,
      label: parsed.data.label ?? null,
      applicationId: parsed.data.applicationId ?? null,
      createdByUserId: auth.sub,
    })
    .returning();

  const [run] = await db
    .insert(scanRuns)
    .values({
      tenantId: auth.tenantId,
      targetId: target.id,
      status: "running",
      trigger: "manual",
      startedAt: new Date(),
      createdByUserId: auth.sub,
    })
    .returning();

  try {
    const result = await runAllScanners(parsed.data.url);
    if (result.findings.length) {
      await db.insert(findings).values(
        result.findings.map((f) => ({
          tenantId: auth.tenantId,
          scanRunId: run.id,
          applicationId: parsed.data.applicationId ?? null,
          module: f.module,
          severity: f.severity,
          title: f.title,
          detail: f.detail,
          category: f.category,
          confidence: f.confidence,
          evidence: f.evidence,
          problemLibraryId: f.problemLibraryId ?? null,
          remediation: f.remediation ?? null,
        })),
      );
    }

    const [updated] = await db
      .update(scanRuns)
      .set({
        status: "succeeded",
        finishedAt: new Date(),
        scores: result.scores,
        summary: {
          findingCount: result.findings.length,
          scanners: result.results.map((r) => r.key),
          meta: result.results.map((r) => ({ key: r.key, meta: r.meta })),
          disclaimer: SCAN_DISCLAIMER,
          finalUrl: result.url,
        },
        updatedAt: new Date(),
      })
      .where(and(eq(scanRuns.id, run.id), eq(scanRuns.tenantId, auth.tenantId)))
      .returning();

    await writeAudit({
      tenantId: auth.tenantId,
      actorUserId: auth.sub,
      action: "scans.run",
      resourceType: "scan_run",
      resourceId: run.id,
      detail: { url: parsed.data.url, findingCount: result.findings.length },
    });

    const findingRows = await db
      .select()
      .from(findings)
      .where(and(eq(findings.scanRunId, run.id), eq(findings.tenantId, auth.tenantId)));

    return ok(
      c,
      {
        run: updated,
        target,
        findings: findingRows,
        disclaimer: SCAN_DISCLAIMER,
      },
      201,
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await db
      .update(scanRuns)
      .set({
        status: "failed",
        finishedAt: new Date(),
        errorMessage: message,
        updatedAt: new Date(),
      })
      .where(and(eq(scanRuns.id, run.id), eq(scanRuns.tenantId, auth.tenantId)));

    return fail(c, 400, "scan_failed", message);
  }
});
