import { Hono } from "hono";
import { auditLogs } from "@finpilot/db";
import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { getDb } from "../lib/db.js";
import { fail, ok } from "../lib/http.js";
import { requireAuth, requireRoles, type AuthVariables } from "../middleware/auth.js";

export const auditRoutes = new Hono<{ Variables: AuthVariables }>();
auditRoutes.use("*", requireAuth);

function parseDate(v: string | undefined, fallback: Date): Date {
  if (!v) return fallback;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? fallback : d;
}

auditRoutes.get("/", requireRoles("tenant_admin", "auditor", "compliance_officer"), async (c) => {
  const auth = c.get("auth");
  const db = getDb();
  const now = new Date();
  const from = parseDate(c.req.query("from"), new Date(now.getTime() - 30 * 864e5));
  const to = parseDate(c.req.query("to"), now);
  const page = Math.max(1, Number(c.req.query("page") || 1));
  const pageSize = Math.min(500, Math.max(1, Number(c.req.query("pageSize") || 100)));
  const offset = (page - 1) * pageSize;
  const action = c.req.query("action");

  const filters = [
    eq(auditLogs.tenantId, auth.tenantId),
    gte(auditLogs.createdAt, from),
  ];
  // Only bound the top when asked: a millisecond "now" can drop rows the database
  // stamped with microseconds in that same millisecond.
  if (c.req.query("to")) filters.push(lte(auditLogs.createdAt, to));
  if (action) filters.push(eq(auditLogs.action, action));
  const where = and(...filters);

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(auditLogs)
    .where(where);
  const rows = await db
    .select()
    .from(auditLogs)
    .where(where)
    .orderBy(desc(auditLogs.createdAt))
    .limit(pageSize)
    .offset(offset);

  return ok(c, {
    items: rows,
    page,
    pageSize,
    total: countRow?.count ?? 0,
    from: from.toISOString(),
    to: to.toISOString(),
    notice: "Append-only audit trail for exam evidence. Human review required.",
  });
});

auditRoutes.get(
  "/export",
  requireRoles("tenant_admin", "auditor", "compliance_officer"),
  async (c) => {
    const auth = c.get("auth");
    const db = getDb();
    const now = new Date();
    const from = parseDate(c.req.query("from"), new Date(now.getTime() - 30 * 864e5));
    const to = parseDate(c.req.query("to"), now);
    const format = (c.req.query("format") || "json").toLowerCase();

    const rows = await db
      .select()
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.tenantId, auth.tenantId),
          gte(auditLogs.createdAt, from),
          c.req.query("to") ? lte(auditLogs.createdAt, to) : undefined,
        ),
      )
      .orderBy(desc(auditLogs.createdAt))
      .limit(5000);

    if (format === "csv") {
      const header = [
        "id",
        "created_at",
        "action",
        "resource_type",
        "resource_id",
        "actor_user_id",
        "ip",
        "detail_json",
      ];
      const lines = [header.join(",")];
      for (const r of rows) {
        const detail = JSON.stringify(r.detail ?? {}).replaceAll('"', '""');
        lines.push(
          [
            r.id,
            r.createdAt?.toISOString?.() ?? "",
            csv(r.action),
            csv(r.resourceType),
            csv(r.resourceId || ""),
            csv(r.actorUserId || ""),
            csv(r.ip || ""),
            `"${detail}"`,
          ].join(","),
        );
      }
      const body = lines.join("\n");
      return c.newResponse(body, 200, {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="finpilot-audit-${from.toISOString().slice(0, 10)}.csv"`,
      });
    }

    if (format === "html") {
      const rowsHtml = rows
        .map(
          (r) =>
            `<tr><td>${esc(r.createdAt?.toISOString?.() || "")}</td><td>${esc(r.action)}</td><td>${esc(r.resourceType)}</td><td>${esc(r.resourceId || "")}</td><td>${esc(r.actorUserId || "")}</td><td>${esc(r.ip || "")}</td></tr>`,
        )
        .join("");
      const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>FinPilot audit export</title>
<style>body{font-family:Georgia,serif;margin:2rem;color:#111}table{border-collapse:collapse;width:100%;font-size:12px}
th,td{border:1px solid #ccc;padding:6px;text-align:left}th{background:#f4f4f4}
@media print{button{display:none}}</style></head><body>
<button onclick="window.print()">Print / Save as PDF</button>
<h1>Audit export</h1>
<p>Tenant ${esc(auth.tenantId)} · ${esc(from.toISOString())} → ${esc(to.toISOString())} · ${rows.length} events</p>
<table><thead><tr><th>Time</th><th>Action</th><th>Resource</th><th>Resource ID</th><th>Actor</th><th>IP</th></tr></thead>
<tbody>${rowsHtml}</tbody></table>
<p>FinPilot append-only audit — exam evidence pack. Not a regulatory filing.</p>
</body></html>`;
      return c.html(html);
    }

    if (format !== "json") {
      return fail(c, 400, "validation_error", "format must be json, csv, or html");
    }

    return ok(c, {
      exportedAt: now.toISOString(),
      from: from.toISOString(),
      to: to.toISOString(),
      count: rows.length,
      items: rows,
      notice: "Exam-ready audit export. Human review required.",
    });
  },
);

function csv(v: string) {
  if (/[",\n]/.test(v)) return `"${v.replaceAll('"', '""')}"`;
  return v;
}

function esc(s: string) {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
