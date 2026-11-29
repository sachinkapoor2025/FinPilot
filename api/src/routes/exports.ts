import { Hono } from "hono";
import { findings, investigationCases, scanRuns, scanTargets } from "@finpilot/db";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "../lib/db.js";
import { fail } from "../lib/http.js";
import { requireAuth, type AuthVariables } from "../middleware/auth.js";

export const exportRoutes = new Hono<{ Variables: AuthVariables }>();
exportRoutes.use("*", requireAuth);

function htmlDoc(title: string, body: string) {
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>${escapeHtml(title)}</title>
<style>
body{font-family:Georgia,serif;max-width:860px;margin:2rem auto;padding:0 1rem;color:#111;line-height:1.45}
h1,h2{font-weight:600} .muted{color:#555} pre{white-space:pre-wrap;background:#f6f6f6;padding:1rem;border-radius:8px}
.meta{font-size:0.9rem;color:#444} @media print{button{display:none}}
</style></head><body>
<button onclick="window.print()">Print / Save as PDF</button>
${body}
<p class="muted">FinPilot export — human review required. Not a regulatory filing.</p>
</body></html>`;
}

function escapeHtml(s: string) {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

exportRoutes.get("/aml/:id", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const row = await db.query.investigationCases.findFirst({
    where: and(
      eq(investigationCases.id, c.req.param("id")),
      eq(investigationCases.tenantId, auth.tenantId),
    ),
  });
  if (!row) return fail(c, 404, "not_found", "Case not found");

  const narrative = row.narrativeFinal || row.narrativeDraft || row.summary || "(no narrative)";
  const body = `
    <h1>AML investigation export</h1>
    <p class="meta">${escapeHtml(row.caseNumber)} · ${escapeHtml(row.status)} · ${escapeHtml(row.severity)}</p>
    <h2>${escapeHtml(row.title)}</h2>
    <p class="meta">Customer: ${escapeHtml(row.customerRef || "—")} · Source: ${escapeHtml(row.alertSource || "—")}</p>
    <h2>Narrative</h2>
    <pre>${escapeHtml(narrative)}</pre>
  `;
  return c.html(htmlDoc(`${row.caseNumber} export`, body));
});

exportRoutes.get("/scans/:id", async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const run = await db.query.scanRuns.findFirst({
    where: and(eq(scanRuns.id, c.req.param("id")), eq(scanRuns.tenantId, auth.tenantId)),
  });
  if (!run) return fail(c, 404, "not_found", "Scan not found");
  const target = await db.query.scanTargets.findFirst({
    where: and(eq(scanTargets.id, run.targetId), eq(scanTargets.tenantId, auth.tenantId)),
  });
  const rows = await db
    .select()
    .from(findings)
    .where(and(eq(findings.scanRunId, run.id), eq(findings.tenantId, auth.tenantId)))
    .orderBy(desc(findings.createdAt));

  const findingHtml = rows
    .map(
      (f) => `<li><strong>${escapeHtml(f.title)}</strong> [${escapeHtml(f.module)}/${escapeHtml(f.severity)}/${escapeHtml(f.confidence)}]<br/><span class="muted">${escapeHtml(f.detail || "")}</span></li>`,
    )
    .join("");

  const scores = JSON.stringify(run.scores || {}, null, 2);
  const body = `
    <h1>Attack surface scan export</h1>
    <p class="meta">${escapeHtml(target?.url || "")} · ${escapeHtml(run.status)}</p>
    <h2>Scores</h2>
    <pre>${escapeHtml(scores)}</pre>
    <h2>Findings (${rows.length})</h2>
    <ol>${findingHtml || "<li>None</li>"}</ol>
  `;
  return c.html(htmlDoc("Scan export", body));
});
