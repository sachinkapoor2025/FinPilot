import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { setAiProvider } from "../lib/ai/provider.js";
import { resetDbCache } from "../lib/db.js";
import { govAgentExecutions } from "@finpilot/db";
import { eq } from "drizzle-orm";
import { getDb } from "../lib/db.js";
import { controlEvaluationSchema, governanceFindingSchema } from "../modules/governance-builder/agent-contracts.js";
import { takeChallengeSnapshot } from "../modules/governance-builder/challenge-snapshot.js";
import { buildPrompt, requestAdvice } from "../modules/governance-builder/agent-llm.js";
import { buildAssessment, type AgentInput } from "../modules/governance-builder/agent-pipeline.js";
import { findFramework } from "../modules/governance-builder/framework-catalog.js";
import { DEFAULT_SCORING } from "../modules/governance-builder/risk-scoring.js";

const input: AgentInput = {
  organisation: { industry: "Banking", tenantId: "secret-tenant" },
  system: { id: "s1", name: "Triage", ownerUserId: "secret-user", personalDataUsage: "personal", businessImpact: "high" },
  frameworks: [findFramework("owasp-llm-top10-2026")!, findFramework("iso-iec-42001-2023")!],
  controls: [{
    id: "c1", code: "C-001", name: "x", status: "in_progress", aiSystemIds: [],
    mappings: [{ frameworkId: "owasp-llm-top10-2026", ref: "LLM01:2026" }],
  }],
  risks: [],
  policyTypes: ["privacy"],
  scoring: DEFAULT_SCORING,
};

const reply = {
  summary: "Draft summary",
  assumptions: ["Assumed staff review output"],
  additionalRisks: [{ category: "bias", description: "Skewed ranking", rationale: "Impact", refs: ["LLM99"], likelihood: 1 }],
  advice: [
    { ref: "LLM02:2026", recommendation: "Redact logs", rationale: "Data", evidence: ["Log sample"] },
    { ref: "A.99", recommendation: "Invented", rationale: "x", evidence: [] },
  ],
};
const fake = (value: unknown) => ({ name: "fake", model: "fake-1", generateJson: async () => value });

describe("Agent 1 rules", () => {
  it("never reports a gap as evidenced without an implemented control", () => {
    const { result, recommendations } = buildAssessment(input, null);
    expect(result.gaps.find((g) => g.ref === "LLM01:2026")?.status).toBe("control_not_evidenced");
    expect(result.information.verified).toEqual([]);
    expect(result.steps).toHaveLength(10);
    expect(recommendations.some((r) => r.kind === "policy" && r.payload.type === "privacy")).toBe(false);
    expect(recommendations.every((r) => r.basis === "rule")).toBe(true);
  });

  it("sends no ids, people or ISO content to a model", () => {
    const { data, excluded } = buildPrompt(input);
    const sent = JSON.stringify(data);
    expect(sent).not.toMatch(/secret-|ISO|42001/);
    expect(excluded).toEqual(["ISO/IEC 42001 AI management system"]);
  });

  it("drops invented references and ignores model scores", async () => {
    const advice = await requestAdvice(fake(reply), input);
    expect(advice.advice.map((a) => a.ref)).toEqual(["LLM02:2026"]);
    expect(advice.additionalRisks[0]).toMatchObject({ refs: [] });
    expect(advice.additionalRisks[0]).not.toHaveProperty("likelihood");
    await expect(requestAdvice(fake({ summary: 1 }), input)).rejects.toThrow("format");
  });
});

describe("Agent 2 contracts", () => {
  const uuid = "3f8b6c1e-2a4d-4c8e-9b1a-7d5e6f4a3b2c";

  it("cannot call a control effective without evidence", () => {
    const evaluation = { executionId: uuid, controlId: uuid, reasoning: "x", evidenceIds: [] };
    expect(controlEvaluationSchema.safeParse({ ...evaluation, outcome: "effective" }).success).toBe(false);
    expect(controlEvaluationSchema.safeParse({ ...evaluation, outcome: "insufficient_evidence" }).success).toBe(true);
  });

  it("gives a finding no way to approve or set status", () => {
    const finding = { executionId: uuid, subject: { type: "control", id: uuid }, severity: "high", title: "Gap", detail: "x" };
    expect(governanceFindingSchema.safeParse(finding).success).toBe(true);
    expect(governanceFindingSchema.safeParse({ ...finding, status: "resolved" }).success).toBe(false);
  });
});

describe.runIf(Boolean(process.env.RUN_DB_TESTS))("Agent 1 API", () => {
  const app = createApp();
  const run = Date.now();
  let tokenA = "";
  let tokenB = "";
  let systemId = "";

  async function call(method: string, path: string, token?: string, body?: unknown) {
    const res = await app.request(`/api/v1/${path}`, {
      method,
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, json: await res.json() };
  }
  const gb = "governance-builder";
  const runAgent = (useAi: boolean, token = tokenA) =>
    call("POST", `${gb}/assessments`, token, { aiSystemId: systemId, useAi });

  async function register(slug: string) {
    const { json } = await call("POST", "auth/register", undefined, {
      tenantName: slug, tenantSlug: slug, email: `admin@${slug}.test`, displayName: "Admin", password: "SecurePass123!",
    });
    return json.data.token as string;
  }

  beforeAll(async () => {
    resetDbCache();
    setAiProvider(null);
    tokenA = await register(`aga${run}`);
    tokenB = await register(`agb${run}`);
    systemId = (await call("POST", `${gb}/ai-systems`, tokenA, { name: "Loan triage" })).json.data.id;
  });
  afterAll(() => setAiProvider(undefined));

  it("needs an adopted framework", async () => {
    expect((await runAgent(false)).json.error.code).toBe("no_framework");
    await call("POST", `${gb}/frameworks/nist-ai-rmf-1.0/adoption`, tokenA, {});
    await call("POST", `${gb}/frameworks/owasp-llm-top10-2026/adoption`, tokenA, {});
  });

  it("stores pending recommendations without changing the registers", async () => {
    const res = await runAgent(false);
    expect(res.status).toBe(201);
    expect(res.json.data.mode).toBe("rules");
    expect(res.json.data.recommendations.every((r: { status: string }) => r.status === "pending")).toBe(true);
    for (const path of ["risks", "controls", "policies"]) {
      expect((await call("GET", `${gb}/${path}`, tokenA)).json.data.items).toEqual([]);
    }
    expect((await call("GET", `${gb}/assessments/${res.json.data.id}`, tokenB)).status).toBe(404);
    expect((await runAgent(false, tokenB)).status).toBe(404);
  });

  it("uses a model only when asked, and falls back on a bad reply", async () => {
    expect((await runAgent(true)).json.error.code).toBe("ai_not_configured");
    setAiProvider(fake(reply));
    expect((await runAgent(true)).json.data).toMatchObject({ mode: "ai_assisted", model: "fake-1" });
    setAiProvider(fake("nonsense"));
    const bad = (await runAgent(true)).json.data;
    expect(bad.mode).toBe("rules");
    expect(bad.aiError).toContain("format");
  });

  it("applies only what a person approves, once", async () => {
    const list = (await call("GET", `${gb}/assessments`, tokenA)).json.data.items;
    const full = (await call("GET", `${gb}/assessments/${list.at(-1).id}`, tokenA)).json.data;
    const first = (kind: string) => full.recommendations.find((r: { kind: string }) => r.kind === kind).id;
    const decide = (ids: string[], decision: string, token = tokenA) =>
      call("POST", `${gb}/recommendations/decide`, token, { ids, decision });
    const count = async (path: string) => (await call("GET", `${gb}/${path}`, tokenA)).json.data.items.length;

    expect((await decide([first("risk")], "approved", tokenB)).json.error.code).toBe("invalid_reference");
    const ids = [first("risk"), first("control"), first("policy")];
    expect((await decide(ids, "approved")).json.data).toEqual({ decided: 3, created: 3, skipped: 0 });
    expect((await decide(ids, "approved")).json.data).toEqual({ decided: 0, created: 0, skipped: 3 });
    expect([await count("risks"), await count("controls"), await count("policies")]).toEqual([1, 1, 1]);

    const rejected = full.recommendations.filter((r: { kind: string }) => r.kind === "control")[1].id;
    expect((await decide([rejected], "rejected")).json.data.created).toBe(0);
    expect(await count("controls")).toBe(1);
  });

  it("publishes only approved policy text and returns edits to draft", async () => {
    const [policy] = (await call("GET", `${gb}/policies`, tokenA)).json.data.items;
    const move = (action: string, token = tokenA) =>
      call("POST", `${gb}/policies/${policy.id}/transition`, token, { action });
    expect((await move("publish")).json.error.code).toBe("invalid_transition");
    expect((await move("submit", tokenB)).status).toBe(404);
    await move("submit");
    await move("approve");
    expect((await move("publish")).json.data).toMatchObject({ status: "published", publishedVersion: 1 });
    const edited = await call("PATCH", `${gb}/policies/${policy.id}`, tokenA, { title: "Changed" });
    expect(edited.json.data).toMatchObject({ status: "draft", version: 2, publishedVersion: 1 });
    expect((await move("publish")).status).toBe(400);
  });

  it("reports counts from the organisation's own records only", async () => {
    const mine = (await call("GET", `${gb}/dashboard`, tokenA)).json.data;
    expect(mine).toMatchObject({ aiSystems: 1, openRisks: 1, totalControls: 1, implementedControls: 0, controlsAwaitingEvidence: 1 });
    expect(mine.draftPolicies).toBe(1);
    expect(mine.pendingApprovals.recommendations).toBeGreaterThan(0);
    expect(mine.recentActivity.length).toBeGreaterThan(0);
    const other = (await call("GET", `${gb}/dashboard`, tokenB)).json.data;
    expect(other).toMatchObject({ aiSystems: 0, openRisks: 0, totalControls: 0, activeAssessments: 0, recentActivity: [] });
    expect((await call("GET", `${gb}/dashboard`)).status).toBe(401);
  });

  it("records each run immutably and gives a challenger its own view", async () => {
    const list = (await call("GET", `${gb}/assessments`, tokenA)).json.data.items;
    const full = (await call("GET", `${gb}/assessments/${list[0].id}`, tokenA)).json.data;
    expect(full.executions).toHaveLength(1);
    expect(full.executions[0]).toMatchObject({ agentRole: "builder" });
    expect(full.executions[0].inputSha256).toHaveLength(64);

    const row = eq(govAgentExecutions.id, full.executions[0].id);
    const refused = { cause: { message: "gov_agent_executions is append-only" } };
    await expect(getDb().update(govAgentExecutions).set({ agentName: "x" }).where(row)).rejects.toMatchObject(refused);
    await expect(getDb().delete(govAgentExecutions).where(row)).rejects.toMatchObject(refused);

    const [stored] = await getDb().select().from(govAgentExecutions).where(row);
    const snapshot = await takeChallengeSnapshot(stored.tenantId, systemId);
    expect(snapshot?.controls).toHaveLength(1);
    expect(snapshot).not.toHaveProperty("gaps");
    expect(await takeChallengeSnapshot("3f8b6c1e-2a4d-4c8e-9b1a-7d5e6f4a3b2c", systemId)).toBeNull();
  });

  it("limits how often it can run", async () => {
    setAiProvider(null);
    await runAgent(false);
    await runAgent(false);
    expect((await runAgent(false)).json.error.code).toBe("rate_limited");
  });
});
