import { beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { resetDbCache } from "../lib/db.js";

const hasDb = Boolean(process.env.DATABASE_URL || process.env.RUN_DB_TESTS);

describe.runIf(hasDb)("auth + tenant isolation", () => {
  const app = createApp();

  beforeAll(() => {
    resetDbCache();
  });

  async function register(slug: string, email: string) {
    const res = await app.request("/api/v1/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        tenantName: `Org ${slug}`,
        tenantSlug: slug,
        email,
        displayName: "Admin",
        password: "SecurePass123!",
      }),
    });
    const json = await res.json();
    return { res, json };
  }

  it("registers and returns token", async () => {
    const slug = `t${Date.now()}`;
    const { res, json } = await register(slug, `admin@${slug}.test`);
    expect(res.status).toBe(201);
    expect(json.data.token).toBeTruthy();
    expect(json.data.tenant.slug).toBe(slug);
  });

  it("blocks cross-tenant application access", async () => {
    const a = `a${Date.now()}`;
    const b = `b${Date.now()}`;
    const regA = await register(a, `admin@${a}.test`);
    const regB = await register(b, `admin@${b}.test`);
    expect(regA.res.status).toBe(201);
    expect(regB.res.status).toBe(201);

    const create = await app.request("/api/v1/applications", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${regA.json.data.token}`,
      },
      body: JSON.stringify({
        name: "Core Banking",
        criticality: "critical",
        languages: ["Java"],
      }),
    });
    const created = await create.json();
    expect(create.status).toBe(201);
    const appId = created.data.id as string;

    const cross = await app.request(`/api/v1/applications/${appId}`, {
      headers: { authorization: `Bearer ${regB.json.data.token}` },
    });
    expect(cross.status).toBe(404);
  });
});

describe("health contract", () => {
  it("returns flat health JSON", async () => {
    const app = createApp();
    const res = await app.request("/health");
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.ok).toBe(true);
    expect(json.service).toBe("finpilot-api");
    expect(json.version).toBeTruthy();
  });
});
