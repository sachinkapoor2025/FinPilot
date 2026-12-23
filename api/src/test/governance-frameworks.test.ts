import { beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { resetDbCache } from "../lib/db.js";
import { findFramework, loadFrameworks } from "../modules/governance-builder/framework-catalog.js";

describe("framework catalogue", () => {
  it("loads every file with unique ids and a source", () => {
    const frameworks = loadFrameworks();
    expect(new Set(frameworks.map((f) => f.id)).size).toBe(frameworks.length);
    expect(frameworks.every((f) => f.sourceUrl.startsWith("https://"))).toBe(true);
  });

  it("has the complete NIST AI RMF 1.0 core", () => {
    const nist = findFramework("nist-ai-rmf-1.0")!;
    expect(nist.categories).toHaveLength(19);
    expect(nist.requirements).toHaveLength(72);
    expect(nist.requirements.every((r) => r.textOrigin === "official")).toBe(true);
  });

  it("keeps ISO text out and blocks it from AI prompts", () => {
    const iso = findFramework("iso-iec-42001-2023")!;
    expect(iso.requirements).toEqual([]);
    expect(iso.categories).toEqual([]);
    expect(iso.aiPromptingAllowed).toBe(false);
  });

  it("only references requirements or categories that exist", () => {
    for (const f of loadFrameworks()) {
      const known = new Set([...f.categories, ...f.requirements].map((x) => x.ref));
      for (const rec of f.recommendations) {
        expect(rec.refs.filter((ref) => !known.has(ref))).toEqual([]);
      }
    }
  });
});

describe.runIf(Boolean(process.env.RUN_DB_TESTS))("framework adoption API", () => {
  const app = createApp();
  const run = Date.now();
  let tokenA = "";
  let tokenB = "";
  let viewerToken = "";

  async function call(method: string, path: string, token?: string, body?: unknown) {
    const res = await app.request(path, {
      method,
      headers: {
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, json: await res.json() };
  }

  const url = (path = "") => `/api/v1/governance-builder/frameworks${path}`;
  const adoptedIds = async (token: string) => {
    const { json } = await call("GET", url(), token);
    return (json.data.items as Array<{ id: string; adoption: unknown }>)
      .filter((f) => f.adoption)
      .map((f) => f.id);
  };

  async function register(slug: string) {
    const { json } = await call("POST", "/api/v1/auth/register", undefined, {
      tenantName: slug,
      tenantSlug: slug,
      email: `admin@${slug}.test`,
      displayName: "Admin",
      password: "SecurePass123!",
    });
    return json.data.token as string;
  }

  beforeAll(async () => {
    resetDbCache();
    tokenA = await register(`fwa${run}`);
    tokenB = await register(`fwb${run}`);
    await call("POST", "/api/v1/users/invite", tokenA, {
      email: `viewer@fwa${run}.test`,
      displayName: "Viewer",
      password: "SecurePass123!",
      roleKey: "readonly",
    });
    const login = await call("POST", "/api/v1/auth/login", undefined, {
      tenantSlug: `fwa${run}`,
      email: `viewer@fwa${run}.test`,
      password: "SecurePass123!",
    });
    viewerToken = login.json.data.token;
  });

  it("requires authentication", async () => {
    expect((await call("GET", url())).status).toBe(401);
  });

  it("lets a viewer read but not adopt", async () => {
    expect((await call("GET", url("/nist-ai-rmf-1.0"), viewerToken)).status).toBe(200);
    expect((await call("POST", url("/nist-ai-rmf-1.0/adoption"), viewerToken, {})).status).toBe(403);
  });

  it("keeps one version per framework, isolated by organisation", async () => {
    expect((await call("POST", url("/owasp-llm-top10-2025/adoption"), tokenA, {})).status).toBe(200);
    expect((await call("POST", url("/owasp-llm-top10-2026/adoption"), tokenA, {})).status).toBe(200);
    expect(await adoptedIds(tokenA)).toEqual(["owasp-llm-top10-2026"]);
    expect(await adoptedIds(tokenB)).toEqual([]);
    expect((await call("DELETE", url("/owasp-llm-top10-2026/adoption"), tokenB)).status).toBe(404);
    expect((await call("DELETE", url("/owasp-llm-top10-2026/adoption"), tokenA)).status).toBe(200);
    expect(await adoptedIds(tokenA)).toEqual([]);
  });

  it("rejects drafts, unknown ids and unknown fields", async () => {
    expect((await call("POST", url("/nist-si-rmf-2.0-ipd/adoption"), tokenA, {})).status).toBe(400);
    expect((await call("GET", url("/nope"), tokenA)).status).toBe(404);
    expect((await call("POST", url("/nist-ai-rmf-1.0/adoption"), tokenA, { tenantId: "x" })).status).toBe(400);
  });
});
