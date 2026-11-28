import { Hono } from "hono";
import { fail, ok } from "../lib/http.js";
import { requireAuth, type AuthVariables } from "../middleware/auth.js";
import {
  getProblem,
  listProblems,
  loadProblemIndex,
} from "../services/problem-library.js";

export const problemRoutes = new Hono<{ Variables: AuthVariables }>();
problemRoutes.use("*", requireAuth);

problemRoutes.get("/meta", (c) => ok(c, loadProblemIndex()));

problemRoutes.get("/", (c) => {
  const result = listProblems({
    q: c.req.query("q") || undefined,
    category: c.req.query("category") || undefined,
    severity: c.req.query("severity") || undefined,
    module: c.req.query("module") || undefined,
    page: Number(c.req.query("page") || 1),
    pageSize: Number(c.req.query("pageSize") || 20),
  });
  return ok(c, result);
});

problemRoutes.get("/:id", (c) => {
  const row = getProblem(c.req.param("id"));
  if (!row) return fail(c, 404, "not_found", "Problem not found");
  return ok(c, {
    ...row,
    notice:
      "Research library entry. Not a live customer finding. AI hypotheses in scenarios are not confirmed facts.",
  });
});
