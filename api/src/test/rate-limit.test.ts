import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { rateLimit } from "../middleware/rate-limit.js";

const app = new Hono();
app.use("*", rateLimit());
app.all("*", (c) => c.text("ok"));

const hit = (path: string, ip?: string, method = "POST", headers: Record<string, string> = {}) =>
  app.request(path, { method, headers }, ip ? { incoming: { socket: { remoteAddress: ip } } } : {});

describe("rate limit", () => {
  it("limits sign-in per address and ignores forged forwarding headers", async () => {
    for (let i = 0; i < 20; i++) expect((await hit("/api/v1/auth/login", "10.0.0.1")).status).toBe(200);
    const blocked = await hit("/api/v1/auth/login", "10.0.0.1", "POST", { "x-forwarded-for": "1.2.3.4" });
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBeTruthy();
    expect((await hit("/api/v1/auth/login", "10.0.0.2")).status).toBe(200);
    expect((await hit("/api/v1/audit", "10.0.0.1", "GET")).status).toBe(200);
  });
});
