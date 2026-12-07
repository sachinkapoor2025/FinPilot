import { describe, expect, it } from "vitest";
import {
  decideAgentToolExecution,
  redactToolArgs,
} from "../services/agent-policy.js";

describe("decideAgentToolExecution", () => {
  it("denies by default when tool is missing", () => {
    const d = decideAgentToolExecution({
      tool: null,
      actorUserId: "user-1",
      tokensUsedMonth: 0,
      monthlyBudgetTokens: 1000,
    });
    expect(d.permission).toBe("deny");
    expect(d.violations).toContain("tool_not_allowed");
  });

  it("requires human approval for sensitive tools and forbids self-approval", () => {
    const missing = decideAgentToolExecution({
      tool: { toolKey: "spend_money", allowed: true, requiresApproval: true },
      actorUserId: "user-1",
      tokensUsedMonth: 0,
      monthlyBudgetTokens: 1000,
    });
    expect(missing.violations).toContain("human_approval_required");

    const self = decideAgentToolExecution({
      tool: { toolKey: "spend_money", allowed: true, requiresApproval: true },
      humanApproved: true,
      approvalTicket: "user-1",
      actorUserId: "user-1",
      tokensUsedMonth: 0,
      monthlyBudgetTokens: 1000,
    });
    expect(self.violations).toContain("self_approval_forbidden");
    expect(self.permission).toBe("deny");

    const ok = decideAgentToolExecution({
      tool: { toolKey: "spend_money", allowed: true, requiresApproval: true },
      humanApproved: true,
      approvalTicket: "approver-2",
      actorUserId: "user-1",
      tokensUsedMonth: 0,
      monthlyBudgetTokens: 1000,
    });
    expect(ok.permission).toBe("allow");
    expect(ok.approval).toBe("approved");
  });

  it("blocks when kill switch active or budget exceeded", () => {
    expect(
      decideAgentToolExecution({
        tool: { toolKey: "read", allowed: true, requiresApproval: false },
        actorUserId: "u",
        tokensUsedMonth: 0,
        monthlyBudgetTokens: 1000,
        killed: true,
      }).violations,
    ).toContain("agent_killed");

    expect(
      decideAgentToolExecution({
        tool: { toolKey: "read", allowed: true, requiresApproval: false },
        actorUserId: "u",
        tokensUsedMonth: 990,
        monthlyBudgetTokens: 1000,
        tokensThisCall: 50,
      }).violations,
    ).toContain("budget_exceeded");
  });

  it("redacts sensitive argument keys", () => {
    expect(redactToolArgs({ query: "ok", api_token: "secret" }).api_token).toBe(
      "[REDACTED]",
    );
  });
});
