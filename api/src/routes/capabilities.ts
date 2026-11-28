import { Hono } from "hono";
import { ok } from "../lib/http.js";
import { requireAuth, type AuthVariables } from "../middleware/auth.js";
import {
  coverageSummary,
  loadCapabilityRegistry,
} from "../services/capability-registry.js";

export const capabilityRoutes = new Hono<{ Variables: AuthVariables }>();
capabilityRoutes.use("*", requireAuth);

capabilityRoutes.get("/", (c) => ok(c, loadCapabilityRegistry()));
capabilityRoutes.get("/coverage", (c) => ok(c, coverageSummary()));
