import { auditLogs } from "@finpilot/db";
import { beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { getDb, resetDbCache } from "../lib/db.js";
import { missingInformation } from "../modules/governance-builder/completeness.js";
import {
  aiSystemCreateSchema,
  aiSystemUpdateSchema,
} from "../modules/governance-builder/schemas.js";

describe("AI system validation", () => {
  it("rejects unknown fields and invalid lifecycle values", () => {
    expect(aiSystemCreateSchema.safeParse({ name: "Bot", tenantId: "x" }).success).toBe(false);
    expect(aiSystemCreateSchema.safeParse({ name: "Bot", lifecycleStatus: "live" }).success).toBe(false);
  });

  it("does not inject defaults into partial updates", () => {
    expect(aiSystemUpdateSchema.parse({ department: "Risk" })).toEqual({ department: "Risk" });
  });

  it("treats blank, unknown and empty values as missing information", () => {
    const missing = missingInformation({
      description: "Scores applications",
      personalDataUsage: "unknown",
      dataSources: [],
    });
    expect(missing).not.toContain("Description");
    expect(missing).toContain("Personal data usage");
    expect(missing).toContain("Data sources");
  });
});

describe.runIf(Boolean(process.env.RUN_DB_TESTS))("governance builder API", () => {
  const app = createApp();
  const run = Date.now();
  let tokenA = "";
  let tokenB = "";
  let viewerToken = "";
  let ownerB = "";
  let systemId = "";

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

  const builder = (path: string) => `/api/v1/governance-builder${path}`;

  async function register(slug: string) {
    const { json } = await call("POST", "/api/v1/auth/register", undefined, {
      tenantName: slug,
      tenantSlug: slug,
      email: `admin@${slug}.test`,
      displayName: "Admin",
      password: "SecurePass123!",
    });
    return json.data as { token: string; user: { id: string } };
  }

  beforeAll(async () => {
    resetDbCache();
    const a = await register(`gba${run}`);
    const b = await register(`gbb${run}`);
    tokenA = a.token;
    tokenB = b.token;
    ownerB = b.user.id;

    await call("POST", "/api/v1/users/invite", tokenA, {
      email: `viewer@gba${run}.test`,
      displayName: "Viewer",
      password: "SecurePass123!",
      roleKey: "readonly",
    });
    const login = await call("POST", "/api/v1/auth/login", undefined, {
      tenantSlug: `gba${run}`,
      email: `viewer@gba${run}.test`,
      password: "SecurePass123!",
    });
    viewerToken = login.json.data.token;
  }, 60_000);

  it("requires authentication", async () => {
    expect((await call("GET", builder("/ai-systems"))).status).toBe(401);
  });

  it("creates a system and reports what is missing", async () => {
    const res = await call("POST", builder("/ai-systems"), tokenA, {
      name: "Loan assistant",
      businessPurpose: "Summarise applications",
    });
    expect(res.status).toBe(201);
    expect(res.json.data.lifecycleStatus).toBe("planned");
    expect(res.json.data.missingInformation).toContain("Owner");
    systemId = res.json.data.id;
  });

  it("hides one organisation's systems from another", async () => {
    expect((await call("GET", builder(`/ai-systems/${systemId}`), tokenB)).status).toBe(404);
    const patch = await call("PATCH", builder(`/ai-systems/${systemId}`), tokenB, { name: "Taken" });
    expect(patch.status).toBe(404);
    const listB = await call("GET", builder("/ai-systems"), tokenB);
    expect(listB.json.data.total).toBe(0);
    const still = await call("GET", builder(`/ai-systems/${systemId}`), tokenA);
    expect(still.json.data.name).toBe("Loan assistant");
  });

  it("refuses an owner from another organisation", async () => {
    const res = await call("PATCH", builder(`/ai-systems/${systemId}`), tokenA, { ownerUserId: ownerB });
    expect(res.status).toBe(400);
    expect(res.json.error.code).toBe("invalid_reference");
  });

  it("lets a viewer read but not write", async () => {
    expect((await call("GET", builder("/ai-systems"), viewerToken)).json.data.total).toBe(1);
    const create = await call("POST", builder("/ai-systems"), viewerToken, { name: "Nope" });
    expect(create.status).toBe(403);
    const org = await call("PATCH", builder("/organisation"), viewerToken, { industry: "x" });
    expect(org.status).toBe(403);
  });

  it("keeps organisation profiles separate and keeps unsent fields", async () => {
    await call("PATCH", builder("/organisation"), tokenA, {
      industry: "Banking",
      jurisdictions: ["AE"],
    });
    const second = await call("PATCH", builder("/organisation"), tokenA, { sizeBand: "250-999" });
    expect(second.json.data.profile.industry).toBe("Banking");
    expect(second.json.data.profile.jurisdictions).toEqual(["AE"]);
    expect((await call("GET", builder("/organisation"), tokenB)).json.data.profile).toBeNull();
  });

  it("does not cut off the newest audit entries", async () => {
    const tenantId = (await call("GET", builder("/organisation"), tokenA)).json.data.profile.tenantId;
    await getDb().insert(auditLogs).values({
      tenantId,
      action: "test.just_written",
      resourceType: "test",
      createdAt: new Date(Date.now() + 5_000),
    });
    for (const path of ["/api/v1/audit", "/api/v1/audit/export"]) {
      expect(JSON.stringify((await call("GET", path, tokenA)).json)).toContain("test.just_written");
    }
  });

  it("records changes in the audit history", async () => {
    const patch = await call("PATCH", builder(`/ai-systems/${systemId}`), tokenA, {
      lifecycleStatus: "testing",
    });
    expect(patch.json).toMatchObject({ data: { lifecycleStatus: "testing" } });
    expect(patch.status).toBe(200);
    const audit = await call("GET", "/api/v1/audit", tokenA);
    const text = JSON.stringify(audit.json);
    expect(text).toContain("governance.ai_system.create");
    expect(text).toContain("governance.ai_system.update");
    expect(text).toContain('"to":"testing"');
    expect(JSON.stringify((await call("GET", "/api/v1/audit", tokenB)).json)).not.toContain(systemId);
  });
});
