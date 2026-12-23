/**
 * Contracts shared by Agent 1 (builder) and a future Agent 2 (independent challenger).
 * Agent 2 is not implemented. Neither agent can approve, publish or change register records:
 * those paths take an authenticated person (decision-service.ts).
 */
import { z } from "zod";

export const AGENT_ROLES = ["builder", "challenger"] as const;
export const SEVERITIES = ["low", "medium", "high", "critical"] as const;
const id = z.uuid();
const text = z.string().trim().min(1).max(5000);
const subject = z.strictObject({ type: z.enum(["risk", "control", "policy", "evidence", "assessment"]), id });

/** One run of one agent, with the exact input it saw. */
export const agentExecutionSchema = z.strictObject({
  agentRole: z.enum(AGENT_ROLES),
  agentName: z.string().max(80),
  mode: z.enum(["rules", "ai_assisted"]),
  model: z.string().max(120).nullable(),
  assessmentId: id,
  inputSnapshot: z.record(z.string(), z.unknown()),
  inputSha256: z.string().length(64),
});

export const agentMessageSchema = z.strictObject({
  executionId: id,
  fromRole: z.enum(AGENT_ROLES),
  toRole: z.enum(AGENT_ROLES),
  body: text,
});

/** GovernanceAssessment is the stored Agent 1 assessment (gov_assessments). */
export const governanceFindingSchema = z.strictObject({
  executionId: id,
  subject,
  severity: z.enum(SEVERITIES),
  title: z.string().trim().min(3).max(200),
  detail: text,
});

export const controlEvaluationSchema = z.strictObject({
  executionId: id,
  controlId: id,
  outcome: z.enum(["effective", "partially_effective", "ineffective", "insufficient_evidence"]),
  reasoning: text,
  /** Evidence the evaluator actually relied on. */
  evidenceIds: z.array(id).max(100),
}).refine(
  (e) => e.outcome === "insufficient_evidence" || e.evidenceIds.length > 0,
  "An effectiveness outcome needs evidence",
);

export const remediationProposalSchema = z.strictObject({ findingId: id, proposal: text });

export const verificationResultSchema = z.strictObject({
  executionId: id,
  findingId: id,
  outcome: z.enum(["passed", "failed"]),
  reasoning: text,
});

export type AgentExecution = z.infer<typeof agentExecutionSchema>;
export type AgentMessage = z.infer<typeof agentMessageSchema>;
export type GovernanceFinding = z.infer<typeof governanceFindingSchema>;
export type ControlEvaluation = z.infer<typeof controlEvaluationSchema>;
export type RemediationProposal = z.infer<typeof remediationProposalSchema>;
export type VerificationResult = z.infer<typeof verificationResultSchema>;

/** What a challenger must implement. It receives facts, not Agent 1's conclusions, and returns proposals. */
export interface ChallengerAgent {
  readonly name: string;
  evaluate(snapshot: ChallengeSnapshot): Promise<{
    findings: Array<Omit<GovernanceFinding, "executionId">>;
    evaluations: Array<Omit<ControlEvaluation, "executionId">>;
  }>;
}

export type ChallengeSnapshot = Readonly<{
  takenAt: string;
  aiSystem: Record<string, unknown>;
  risks: ReadonlyArray<Record<string, unknown>>;
  controls: ReadonlyArray<Record<string, unknown>>;
  policies: ReadonlyArray<Record<string, unknown>>;
  evidence: ReadonlyArray<Record<string, unknown>>;
}>;
