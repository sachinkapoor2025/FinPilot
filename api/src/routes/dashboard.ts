import { Hono } from "hono";
import {
  agentRuns,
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
import { loadEntitlements } from "../middleware/entitlements.js";
import { hasPack, hasSuite } from "../lib/entitlements.js";

export const dashboardRoutes = new Hono<{ Variables: AuthVariables }>();
dashboardRoutes.use("*", requireAuth);

dashboardRoutes.get("/overview", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const ent = await loadEntitlements(auth.tenantId);
  const kpis: Array<Record<string, unknown>> = [];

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

  // Platform KPIs
  kpis.push({
    id: "applications_total",
    label: "Applications",
    value: totals?.applications ?? 0,
    source: "/api/v1/applications",
    status: "ok",
    suite: "platform",
  });
  kpis.push({
    id: "critical_apps",
    label: "Critical applications",
    value: totals?.critical ?? 0,
    source: "/api/v1/applications?criticality=critical",
    status: "ok",
    suite: "platform",
  });

  const [approvals] = await db
    .select({
      pending: sql<number>`count(*) filter (where ${approvalRequests.status} = 'pending')::int`,
    })
    .from(approvalRequests)
    .where(eq(approvalRequests.tenantId, auth.tenantId));
  kpis.push({
    id: "approvals_pending",
    label: "Pending approvals",
    value: approvals?.pending ?? 0,
    source: "/api/v1/approvals?status=pending",
    status: "ok",
    suite: "platform",
  });

  if (hasSuite(ent, "finance")) {
    if (hasPack(ent, "scans")) {
      const [scan] = await db
        .select({ runs: sql<number>`count(*)::int` })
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
      kpis.push(
        {
          id: "scan_runs",
          label: "URL scans run",
          value: scan?.runs ?? 0,
          source: "/api/v1/scans",
          status: "ok",
          suite: "finance",
          pack: "scans",
        },
        {
          id: "open_findings",
          label: "Open findings",
          value: sec?.openAll ?? 0,
          source: "/api/v1/findings?status=open",
          status: "ok",
          suite: "finance",
          pack: "scans",
        },
        {
          id: "cyber_open",
          label: "Open cyber findings",
          value: sec?.openCyber ?? 0,
          source: "/api/v1/findings?module=cyber",
          status: "ok",
          suite: "finance",
          pack: "scans",
        },
        {
          id: "risk_open",
          label: "Open risk findings",
          value: sec?.openRisk ?? 0,
          source: "/api/v1/findings?module=risk",
          status: "ok",
          suite: "finance",
          pack: "scans",
        },
      );
    }

    if (hasPack(ent, "aml_kyc")) {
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
      kpis.push({
        id: "aml_open_cases",
        label: "Open AML cases",
        value: aml?.openCases ?? 0,
        source: "/api/v1/aml/cases",
        status: "ok",
        suite: "finance",
        pack: "aml_kyc",
      });
    }

    if (hasPack(ent, "credit")) {
      const [credit] = await db
        .select({
          openCases: sql<number>`count(*) filter (where ${investigationCases.status} in ('open','investigating','pending_approval','escalated'))::int`,
        })
        .from(investigationCases)
        .where(
          and(
            eq(investigationCases.tenantId, auth.tenantId),
            eq(investigationCases.pack, "credit"),
          ),
        );
      kpis.push({
        id: "credit_open_cases",
        label: "Open credit cases",
        value: credit?.openCases ?? 0,
        source: "/api/v1/credit/cases",
        status: "ok",
        suite: "finance",
        pack: "credit",
      });
    }

    if (hasPack(ent, "claims")) {
      const [claims] = await db
        .select({
          openCases: sql<number>`count(*) filter (where ${investigationCases.status} in ('open','investigating','pending_approval','escalated'))::int`,
        })
        .from(investigationCases)
        .where(
          and(
            eq(investigationCases.tenantId, auth.tenantId),
            eq(investigationCases.pack, "claims"),
          ),
        );
      kpis.push({
        id: "claims_open_cases",
        label: "Open claims cases",
        value: claims?.openCases ?? 0,
        source: "/api/v1/claims/cases",
        status: "ok",
        suite: "finance",
        pack: "claims",
      });
    }
  }

  if (hasSuite(ent, "ai_governance")) {
    const [runs] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(agentRuns)
      .where(eq(agentRuns.tenantId, auth.tenantId));
    kpis.push({
      id: "ai_agent_runs",
      label: "AI agent runs",
      value: runs?.count ?? 0,
      source: "/api/v1/ai-governance/inventory",
      status: "ok",
      suite: "ai_governance",
    });
  }

  return ok(c, {
    generatedAt: new Date().toISOString(),
    dataFreshness: "live",
    entitlements: ent,
    skus: {
      platform: true,
      finance_workbench: hasSuite(ent, "finance"),
      ai_governance: hasSuite(ent, "ai_governance"),
    },
    kpis,
  });
});
