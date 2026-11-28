import { Hono } from "hono";
import { cors } from "hono/cors";
import { env } from "./env.js";
import { authRoutes } from "./routes/auth.js";
import { tenantRoutes } from "./routes/tenants.js";
import { applicationRoutes } from "./routes/applications.js";
import { dashboardRoutes } from "./routes/dashboard.js";

export function createApp() {
  const app = new Hono();

  app.use(
    "*",
    cors({
      origin: env.corsOrigin === "*" ? "*" : env.corsOrigin.split(","),
      allowHeaders: ["Content-Type", "Authorization"],
      allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    }),
  );

  // Preserve production health contract (no { data } envelope)
  const healthBody = () => ({
    ok: true,
    service: "finpilot-api",
    version: env.appVersion,
    ts: new Date().toISOString(),
  });
  app.get("/health", (c) => c.json(healthBody()));
  app.get("/", (c) => c.json(healthBody()));

  app.route("/api/v1/auth", authRoutes);
  app.route("/api/v1/tenants", tenantRoutes);
  app.route("/api/v1/applications", applicationRoutes);
  app.route("/api/v1/dashboard", dashboardRoutes);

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
