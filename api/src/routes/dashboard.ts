import { Hono } from "hono";
import { applications, approvalRequests, investigationCases } from "@finpilot/db";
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
      highDebt: sql<number>`count(*) filter (where coalesce(${applications.technicalDebtScore}, 0) >= 70)::int`,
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
        id: "applications_critical",
        label: "Critical applications",
        value: totals?.critical ?? 0,
        source: "/api/v1/applications?criticality=critical",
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
        id: "security_posture",
        label: "Security posture",
        value: null,
        status: "data_not_connected",
        message: "Cybersecurity module not connected yet",
      },
      {
        id: "cloud_spend",
        label: "Cloud spend",
        value: null,
        status: "data_not_connected",
        message: "Cloud cost integration not connected yet",
      },
    ],
  });
});
