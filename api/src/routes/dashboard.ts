import { Hono } from "hono";
import {
  applications,
  approvalRequests,
  findings,
  investigationCases,
  scanRuns,
} from "@finpilot/db";
import { and, eq, isNull, sql } from "drizzle-orm";
import { getDb } from "../lib/db.js";
import { ok } from "../lib/http.js";
import { requireAuth, type AuthVariables } from "../middleware/auth.js";

export const dashboardRoutes = new Hono<{ Variables: AuthVariables }>();
dashboardRoutes.use("*", requireAuth);

dashboardRoutes.get("/overview", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const base = and(
    eq(applications.tenantId, auth.tenantId),
    isNull(applications.deletedAt),
  );

  const [totals] = await db
    .select({
      applications: sql<number>`count(*)::int`,
      critical: sql<number>`count(*) filter (where ${applications.criticality} = 'critical')::int`,
    })
    .from(applications)
    .where(base);

  const [aml] = await db
    .select({
      openCases: sql<number>`count(*) filter (where ${investigationCases.status} in ('open','investigating','pending_approval','escalated'))::int`,
    })
    .from(investigationCases)
    .where(
      and(
        eq(investigationCases.tenantId, auth.tenantId),
        eq(investigationCases.pack, "aml_kyc"),
      ),
    );

  const [approvals] = await db
    .select({
      pending: sql<number>`count(*) filter (where ${approvalRequests.status} = 'pending')::int`,
    })
    .from(approvalRequests)
    .where(eq(approvalRequests.tenantId, auth.tenantId));

  const [scan] = await db
    .select({
      runs: sql<number>`count(*)::int`,
    })
    .from(scanRuns)
    .where(eq(scanRuns.tenantId, auth.tenantId));

  const [sec] = await db
    .select({
      openCyber: sql<number>`count(*) filter (where ${findings.module} = 'cyber' and ${findings.status} = 'open')::int`,
      openRisk: sql<number>`count(*) filter (where ${findings.module} = 'risk' and ${findings.status} = 'open')::int`,
      openAll: sql<number>`count(*) filter (where ${findings.status} = 'open')::int`,
    })
    .from(findings)
    .where(eq(findings.tenantId, auth.tenantId));

  return ok(c, {
    generatedAt: new Date().toISOString(),
    dataFreshness: "live",
    kpis: [
      {
        id: "applications_total",
        label: "Applications",
        value: totals?.applications ?? 0,
        source: "/api/v1/applications",
        status: "ok",
      },
      {
        id: "scan_runs",
        label: "URL scans run",
        value: scan?.runs ?? 0,
        source: "/api/v1/scans",
        status: "ok",
      },
      {
        id: "open_findings",
        label: "Open findings",
        value: sec?.openAll ?? 0,
        source: "/api/v1/findings?status=open",
        status: "ok",
      },
      {
        id: "cyber_open",
        label: "Open cyber findings",
        value: sec?.openCyber ?? 0,
        source: "/api/v1/findings?module=cyber",
        status: "ok",
      },
      {
        id: "risk_open",
        label: "Open risk findings",
        value: sec?.openRisk ?? 0,
        source: "/api/v1/findings?module=risk",
        status: "ok",
      },
      {
        id: "aml_open_cases",
        label: "Open AML cases",
        value: aml?.openCases ?? 0,
        source: "/api/v1/aml/cases",
        status: "ok",
      },
      {
        id: "approvals_pending",
        label: "Pending approvals",
        value: approvals?.pending ?? 0,
        source: "/api/v1/approvals?status=pending",
        status: "ok",
      },
      {
        id: "critical_apps",
        label: "Critical applications",
        value: totals?.critical ?? 0,
        source: "/api/v1/applications?criticality=critical",
        status: "ok",
      },
    ],
  });
});
