/** Deny-by-default agent tool execution decisions (pure, unit-testable). */

export const SENSITIVE_AGENT_TOOLS = new Set([
  "write_external",
  "spend_money",
  "change_permissions",
  "exfiltrate",
  "delete_data",
]);

export type AgentToolRow = {
  toolKey: string;
  allowed: boolean;
  requiresApproval: boolean;
};

export type AgentPolicyInput = {
  tool: AgentToolRow | null;
  humanApproved?: boolean;
  approvalTicket?: string | null;
  actorUserId: string;
  tokensUsedMonth: number;
  monthlyBudgetTokens: number;
  tokensThisCall?: number;
  killed?: boolean;
};

export type AgentPolicyDecision = {
  permission: "allow" | "deny";
  approval: string | null;
  result: "succeeded" | "blocked";
  violations: string[];
};

export function decideAgentToolExecution(input: AgentPolicyInput): AgentPolicyDecision {
  const violations: string[] = [];
  let permission: "allow" | "deny" = "deny";
  let approval: string | null = null;
  let result: "succeeded" | "blocked" = "blocked";
  const tokens = input.tokensThisCall ?? 50;

  if (input.killed) {
    return {
      permission: "deny",
      approval: null,
      result: "blocked",
      violations: ["agent_killed"],
    };
  }

  const tool = input.tool;
  if (!tool || !tool.allowed) {
    violations.push("tool_not_allowed");
  } else if (tool.requiresApproval || SENSITIVE_AGENT_TOOLS.has(tool.toolKey)) {
    if (!input.humanApproved || !input.approvalTicket) {
      violations.push("human_approval_required");
      approval = "missing";
    } else if (input.approvalTicket === input.actorUserId) {
      violations.push("self_approval_forbidden");
      approval = "rejected_self";
    } else {
      permission = "allow";
      approval = "approved";
      result = "succeeded";
    }
  } else {
    permission = "allow";
    result = "succeeded";
  }

  if (permission === "allow" && input.tokensUsedMonth + tokens > input.monthlyBudgetTokens) {
    permission = "deny";
    result = "blocked";
    violations.push("budget_exceeded");
  }

  return { permission, approval, result, violations };
}

export function redactToolArgs(args: Record<string, unknown> | undefined): Record<string, unknown> {
  const redacted = { ...(args || {}) };
  for (const k of Object.keys(redacted)) {
    if (/secret|password|token|ssn|card/i.test(k)) redacted[k] = "[REDACTED]";
  }
  return redacted;
}
