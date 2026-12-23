import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { resetDbCache } from "../lib/db.js";
import { LocalFileStorage } from "../lib/storage/index.js";
import { DEFAULT_SCORING, scoreRisk, scoringConfigSchema } from "../modules/governance-builder/risk-scoring.js";
import { checkUpload } from "../modules/governance-builder/upload.js";

describe("risk scoring", () => {
  const score = (likelihood: number, impact: number, controlEffectiveness = "none") =>
    scoreRisk({ likelihood, impact, controlEffectiveness }, DEFAULT_SCORING);

  it("is deterministic with level boundaries", () => {
    expect(score(2, 2).inherentLevel).toBe("low");
    expect(score(1, 5).inherentLevel).toBe("medium");
    expect(score(2, 5).inherentLevel).toBe("high");
    expect(score(4, 5).inherentLevel).toBe("critical");
    expect(score(5, 5, "strong")).toMatchObject({ inherent: 25, residual: 10, residualLevel: "high" });
    expect(score(1, 1, "strong").residual).toBe(1);
  });

  it("rejects inconsistent configuration", () => {
    expect(scoringConfigSchema.safeParse({ ...DEFAULT_SCORING, highFrom: 3 }).success).toBe(false);
    expect(scoringConfigSchema.safeParse({ ...DEFAULT_SCORING, weakReductionPct: 80 }).success).toBe(false);
  });
});

describe("upload checks", () => {
  const bytes = (s: string) => new TextEncoder().encode(s);

  it("requires an allowed extension and matching content", () => {
    expect(checkUpload("a.exe", bytes("MZ"))).toHaveProperty("error");
    expect(checkUpload("a.pdf", bytes("not a pdf"))).toHaveProperty("error");
    expect(checkUpload("../../a.pdf", bytes("%PDF-1.7"))).toMatchObject({ fileName: "a.pdf" });
  });

  it("keeps storage inside its root", async () => {
    const storage = new LocalFileStorage(join(tmpdir(), "fp-root"));
    await expect(storage.put("../escape", bytes("x"))).rejects.toThrow("Invalid storage key");
  });
});

describe.runIf(Boolean(process.env.RUN_DB_TESTS))("risk, policy, control and evidence API", () => {
  process.env.EVIDENCE_DIR = mkdtempSync(join(tmpdir(), "fp-evidence-"));
  const app = createApp();
  const run = Date.now();
  let tokenA = "";
  let tokenB = "";
  let viewer = "";
  let systemId = "";
  let controlId = "";
  let evidenceId = "";

  async function call(method: string, path: string, token?: string, body?: unknown) {
    const form = body instanceof FormData;
    const res = await app.request(path, {
      method,
      headers: {
        ...(form ? {} : { "content-type": "application/json" }),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : form ? body : JSON.stringify(body),
    });
    const text = await res.text();
    const json = res.headers.get("content-type")?.includes("json") ? JSON.parse(text) : null;
    return { status: res.status, json, text, headers: res.headers };
  }

  const gb = (path: string) => `/api/v1/governance-builder${path}`;
  const upload = (name: string, content: string, meta?: unknown) => {
    const form = new FormData();
    form.set("file", new File([content], name));
    if (meta) form.set("meta", JSON.stringify(meta));
    return form;
  };
  const controlStatus = async () =>
    (await call("GET", gb("/controls"), tokenA)).json.data.items.find((c: { id: string }) => c.id === controlId).status;

  async function register(slug: string) {
    const { json } = await call("POST", "/api/v1/auth/register", undefined, {
      tenantName: slug, tenantSlug: slug, email: `admin@${slug}.test`, displayName: "Admin", password: "SecurePass123!",
    });
    return json.data.token as string;
  }

  beforeAll(async () => {
    resetDbCache();
    tokenA = await register(`rga${run}`);
    tokenB = await register(`rgb${run}`);
    await call("POST", "/api/v1/users/invite", tokenA, {
      email: `viewer@rga${run}.test`, displayName: "Viewer", password: "SecurePass123!", roleKey: "readonly",
    });
    viewer = (await call("POST", "/api/v1/auth/login", undefined, {
      tenantSlug: `rga${run}`, email: `viewer@rga${run}.test`, password: "SecurePass123!",
    })).json.data.token;
    systemId = (await call("POST", gb("/ai-systems"), tokenA, { name: "Loan triage" })).json.data.id;
  });

  it("scores risks on the server and isolates organisations", async () => {
    const risk = { aiSystemId: systemId, category: "bias", description: "Unfair ranking", likelihood: 4, impact: 5 };
    expect((await call("POST", gb("/risks"), tokenA, { ...risk, inherent: 1 })).status).toBe(400);
    expect((await call("POST", gb("/risks"), tokenB, risk)).status).toBe(400);
    expect((await call("POST", gb("/risks"), viewer, risk)).status).toBe(403);
    expect((await call("POST", gb("/risks"), tokenA, { ...risk, controlEffectiveness: "partial" })).status).toBe(201);
    const [item] = (await call("GET", gb("/risks"), tokenA)).json.data.items;
    expect(item).toMatchObject({ code: "R-001", inherent: 20, residual: 12, effectivenessSupported: false });
    expect((await call("GET", gb("/risks"), tokenB)).json.data.items).toEqual([]);
    expect((await call("PATCH", gb(`/risks/${item.id}`), tokenB, { impact: 1 })).status).toBe(404);
  });

  it("proposes controls only from an adopted framework, once", async () => {
    const body = { frameworkId: "owasp-llm-top10-2026" };
    expect((await call("POST", gb("/controls/propose"), tokenA, body)).status).toBe(400);
    await call("POST", gb("/frameworks/owasp-llm-top10-2026/adoption"), tokenA, {});
    expect((await call("POST", gb("/controls/propose"), tokenA, body)).json.data.created).toBe(10);
    expect((await call("POST", gb("/controls/propose"), tokenA, body)).json.data.created).toBe(0);
    controlId = (await call("GET", gb("/controls"), tokenA)).json.data.items[0].id;
    const bad = { name: "X1", mappings: [{ frameworkId: "nist-ai-rmf-1.0", ref: "Govern 99" }] };
    expect((await call("POST", gb("/controls"), tokenA, bad)).status).toBe(400);
  });

  it("requires accepted evidence before a control is implemented", async () => {
    const implemented = { status: "implemented" };
    expect((await call("PATCH", gb(`/controls/${controlId}`), tokenA, implemented)).json.error.code).toBe("evidence_required");
    const res = await call("POST", gb("/evidence"), tokenA, upload("test.txt", "results", { title: "Test run", controlIds: [controlId] }));
    expect(res.status).toBe(201);
    evidenceId = res.json.data.id;
    expect((await call("PATCH", gb(`/controls/${controlId}`), tokenA, implemented)).status).toBe(400);
    await call("PATCH", gb(`/evidence/${evidenceId}`), tokenA, { status: "accepted" });
    expect((await call("PATCH", gb(`/controls/${controlId}`), tokenA, implemented)).status).toBe(200);
  });

  it("keeps file versions, re-opens review and downgrades the control", async () => {
    expect((await call("POST", gb(`/evidence/${evidenceId}/files`), tokenA, upload("v2.txt", "newer"))).status).toBe(201);
    expect(await controlStatus()).toBe("needs_improvement");
    const first = await call("GET", gb(`/evidence/${evidenceId}/files/1`), tokenA);
    expect(first.text).toBe("results");
    expect(first.headers.get("content-disposition")).toContain("attachment");
    expect((await call("GET", gb(`/evidence/${evidenceId}/files/1`), tokenB)).status).toBe(404);
    expect((await call("POST", gb("/evidence"), tokenB, upload("a.txt", "x", { title: "Bad", controlIds: [controlId] }))).status).toBe(400);
    expect((await call("POST", gb("/evidence"), tokenA, upload("a.pdf", "x", { title: "Bad" }))).status).toBe(400);
  });

  it("stops self-approval once someone else could approve", async () => {
    const made = await call("POST", gb("/policies"), tokenA, { type: "security" });
    const move = (action: string, token: string) =>
      call("POST", gb(`/policies/${made.json.data.id}/transition`), token, { action });
    await call("POST", "/api/v1/users/invite", tokenA, {
      email: `manager@rga${run}.test`, displayName: "Manager", password: "SecurePass123!", roleKey: "ai_governance_officer",
    });
    const manager = (await call("POST", "/api/v1/auth/login", undefined, {
      tenantSlug: `rga${run}`, email: `manager@rga${run}.test`, password: "SecurePass123!",
    })).json.data.token;

    await move("submit", tokenA);
    expect((await move("approve", tokenA)).json.error.code).toBe("second_person_required");
    expect((await move("approve", manager)).status).toBe(200);

    const item = (await call("POST", gb("/evidence"), tokenA, upload("own.txt", "mine", { title: "Own upload" }))).json.data;
    const accept = (token: string) => call("PATCH", gb(`/evidence/${item.id}`), token, { status: "accepted" });
    expect((await accept(tokenA)).json.error.code).toBe("second_person_required");
    expect((await accept(manager)).status).toBe(200);
    const relinked = await call("PATCH", gb(`/evidence/${item.id}`), tokenA, { controlIds: [controlId], status: "accepted" });
    expect(relinked.json.data.status).toBe("submitted");
  });

  it("creates draft policies and preserves every version", async () => {
    const made = await call("POST", gb("/policies"), tokenA, { type: "privacy" });
    expect(made.json.data).toMatchObject({ status: "draft", version: 1 });
    expect((await call("POST", gb("/policies"), tokenA, { type: "privacy" })).status).toBe(400);
    const id = made.json.data.id;
    expect((await call("PATCH", gb(`/policies/${id}`), tokenA, { status: "published" })).status).toBe(400);
    await call("PATCH", gb(`/policies/${id}`), tokenA, { sections: { purpose: "Updated" } });
    const full = (await call("GET", gb(`/policies/${id}`), tokenA)).json.data;
    expect(full.version).toBe(2);
    expect(full.sections.scope).toBeTruthy();
    expect(full.versions.map((v: { version: number }) => v.version)).toEqual([2, 1]);
    expect((await call("GET", gb(`/policies/${id}`), tokenB)).status).toBe(404);
  });
});
