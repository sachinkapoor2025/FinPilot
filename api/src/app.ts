import { Hono } from "hono";
import { cors } from "hono/cors";
import { env } from "./env.js";
import { authRoutes } from "./routes/auth.js";
import { tenantRoutes } from "./routes/tenants.js";
import { applicationRoutes } from "./routes/applications.js";
import { dashboardRoutes } from "./routes/dashboard.js";
import { problemRoutes } from "./routes/problems.js";
import { capabilityRoutes } from "./routes/capabilities.js";
import { integrationRoutes } from "./routes/integrations.js";
import { amlRoutes } from "./routes/aml.js";
import { approvalRoutes } from "./routes/approvals.js";
import { scanRoutes } from "./routes/scans.js";
import { findingRoutes } from "./routes/findings.js";
import { userRoutes } from "./routes/users.js";
import { exportRoutes } from "./routes/exports.js";
import { auditRoutes } from "./routes/audit.js";
import { creditRoutes, claimsRoutes } from "./routes/investigation-pack.js";
import { scimRoutes } from "./routes/scim.js";
import { ingestRoutes } from "./routes/ingest.js";
import { aiGovernanceRoutes } from "./routes/ai-governance.js";
import { complianceRoutes } from "./routes/compliance.js";
import { playbookRoutes } from "./routes/playbooks.js";
import { governanceBuilderRoutes } from "./modules/governance-builder/routes.js";
import { requireAuth } from "./middleware/auth.js";
import { rateLimit } from "./middleware/rate-limit.js";
import {
  attachEntitlements,
  requirePack,
  requireSuite,
} from "./middleware/entitlements.js";
import type { PackKey, SuiteKey } from "./lib/entitlements.js";

function gatedSuite(suite: SuiteKey, routes: Hono<any>) {
  const gate = new Hono();
  gate.use("*", requireAuth, attachEntitlements, requireSuite(suite));
  gate.route("/", routes);
  return gate;
}

function gatedPack(pack: PackKey, routes: Hono<any>) {
  const gate = new Hono();
  gate.use("*", requireAuth, attachEntitlements, requirePack(pack));
  gate.route("/", routes);
  return gate;
}

export function createApp() {
  const app = new Hono();

  app.use(
    "*",
    cors({
      origin: env.corsOrigin === "*" ? "*" : env.corsOrigin.split(","),
      allowHeaders: ["Content-Type", "Authorization", "X-FinPilot-Tenant"],
      allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    }),
  );

  app.use("*", rateLimit());

  const healthBody = () => ({
    ok: true,
    service: "finpilot-api",
    version: env.appVersion,
    ts: new Date().toISOString(),
  });
  app.get("/health", (c) => c.json(healthBody()));
  app.get("/", (c) => c.json(healthBody()));

  // Platform (always)
  app.route("/api/v1/auth", authRoutes);
  app.route("/api/v1/tenants", tenantRoutes);
  app.route("/api/v1/applications", applicationRoutes);
  app.route("/api/v1/dashboard", dashboardRoutes);
  app.route("/api/v1/problems", problemRoutes);
  app.route("/api/v1/capabilities", capabilityRoutes);
  app.route("/api/v1/integrations", integrationRoutes);
  app.route("/api/v1/approvals", approvalRoutes);
  app.route("/api/v1/users", userRoutes);
  app.route("/api/v1/exports", exportRoutes);
  app.route("/api/v1/audit", auditRoutes);
  app.route("/api/v1/compliance", complianceRoutes);
  app.route("/scim/v2", scimRoutes);

  // Finance suite / packs
  app.route("/api/v1/aml", gatedPack("aml_kyc", amlRoutes));
  app.route("/api/v1/credit", gatedPack("credit", creditRoutes));
  app.route("/api/v1/claims", gatedPack("claims", claimsRoutes));
  app.route("/api/v1/scans", gatedPack("scans", scanRoutes));
  app.route("/api/v1/findings", gatedSuite("finance", findingRoutes));
  app.route("/api/v1/ingest", gatedSuite("finance", ingestRoutes));
  app.route("/api/v1/playbooks", gatedSuite("finance", playbookRoutes));

  // AI Governance suite
  app.route("/api/v1/ai-governance", gatedSuite("ai_governance", aiGovernanceRoutes));
  app.route("/api/v1/governance-builder", gatedSuite("ai_governance", governanceBuilderRoutes));

  app.notFound((c) =>
    c.json({ error: { code: "not_found", message: "Route not found" } }, 404),
  );

  app.onError((err, c) => {
    console.error(err);
    return c.json(
      { error: { code: "internal_error", message: "Internal server error" } },
      500,
    );
  });

  return app;
}

export type FinPilotApp = ReturnType<typeof createApp>;
