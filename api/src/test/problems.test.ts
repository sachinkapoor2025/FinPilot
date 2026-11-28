import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import {
  listProblems,
  loadProblemIndex,
  getProblem,
} from "../services/problem-library.js";

describe("problem library data", () => {
  it("has at least 1000 distinct problems across 42 domains", () => {
    const index = loadProblemIndex();
    expect(Number(index.totalProblems)).toBeGreaterThanOrEqual(1000);
    expect((index.domains as unknown[]).length).toBe(42);
    const page = listProblems({ page: 1, pageSize: 5 });
    expect(page.total).toBeGreaterThanOrEqual(1000);
    expect(page.items[0].id).toMatch(/^FP-P-/);
    const one = getProblem(page.items[0].id);
    expect(one?.scenario).toBeTruthy();
    expect((one?.scenario as { factClasses?: unknown }).factClasses).toBeTruthy();
  });
});

describe("problems API auth", () => {
  it("rejects unauthenticated access", async () => {
    const app = createApp();
    const res = await app.request("/api/v1/problems");
    expect(res.status).toBe(401);
  });
});
