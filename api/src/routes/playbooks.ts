import { Hono } from "hono";
import { z } from "zod";
import { getProblem, listProblems } from "../services/problem-library.js";
import { fail, ok } from "../lib/http.js";
import { writeAudit } from "../lib/audit.js";
import { requireAuth, type AuthVariables } from "../middleware/auth.js";

/**
 * Execute a researched problem as a guided playbook checklist (not live detection).
 */
export const playbookRoutes = new Hono<{ Variables: AuthVariables }>();
playbookRoutes.use("*", requireAuth);

playbookRoutes.get("/", (c) => {
  const q = c.req.query("q");
  const category = c.req.query("category");
  const module = c.req.query("module");
  const page = Math.max(1, Number(c.req.query("page") || 1));
  const pageSize = Math.min(50, Math.max(1, Number(c.req.query("pageSize") || 20)));
  const result = listProblems({ q: q || undefined, category, module, page, pageSize });
  return ok(c, {
    ...result,
    notice: "Playbooks are research-backed checklists — not live detectors.",
  });
});

playbookRoutes.get("/:id", (c) => {
  const problem = getProblem(c.req.param("id"));
  if (!problem) return fail(c, 404, "not_found", "Playbook not found");
  return ok(c, {
    playbook: problem,
    checklist: [
      ...((problem.detectionSignals as string[] | undefined) || []).map((s, i) => ({
        id: `detect-${i}`,
        phase: "detect",
        text: s,
      })),
      {
        id: "analyze",
        phase: "analyze",
        text:
          (problem as { proposedSolution?: string }).proposedSolution ||
          "Document analysis steps with citations",
      },
      {
        id: "govern",
        phase: "govern",
        text: "Route high-risk disposition through dual-control approval; AI remains suggestion-only",
      },
      {
        id: "evidence",
        phase: "evidence",
        text: "Export case/audit pack for exam readiness",
      },
    ],
    notice: "Running a playbook does not change customer systems. Human owns outcomes.",
  });
});

playbookRoutes.post("/:id/run", async (c) => {
  const auth = c.get("auth");
  const problem = getProblem(c.req.param("id"));
  if (!problem) return fail(c, 404, "not_found", "Playbook not found");
  const body = z
    .object({
      notes: z.string().max(4000).optional(),
      completedStepIds: z.array(z.string()).optional(),
    })
    .safeParse(await c.req.json().catch(() => ({})));

  const run = {
    playbookId: problem.id,
    name: problem.name,
    startedAt: new Date().toISOString(),
    completedStepIds: body.success ? body.data.completedStepIds || [] : [],
    notes: body.success ? body.data.notes || null : null,
    status: "recorded",
    binding: false,
  };

  await writeAudit({
    tenantId: auth.tenantId,
    actorUserId: auth.sub,
    action: "playbook.run",
    resourceType: "problem_playbook",
    resourceId: problem.id,
    detail: run,
  });

  return ok(c, {
    run,
    notice: "Playbook run recorded in audit log. No automated remediation executed.",
  });
});
