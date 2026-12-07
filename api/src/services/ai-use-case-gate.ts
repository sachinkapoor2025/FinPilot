import { aiUseCases } from "@finpilot/db";
import { and, eq } from "drizzle-orm";
import { getDb } from "../lib/db.js";
import { hasSuite } from "../lib/entitlements.js";
import { loadEntitlements } from "../middleware/entitlements.js";

/** Map Finance pack → default AI use-case key */
export const PACK_USE_CASE_KEY: Record<string, string> = {
  aml_kyc: "aml_investigation",
  credit: "credit_memo",
  claims: "claims_investigation",
};

export type UseCaseGateResult =
  | {
      allowed: true;
      ungoverned: boolean;
      useCase: typeof aiUseCases.$inferSelect | null;
    }
  | {
      allowed: false;
      ungoverned: boolean;
      useCase: typeof aiUseCases.$inferSelect | null;
      reason: string;
      code: "use_case_killed" | "use_case_paused" | "use_case_not_approved";
    };

/**
 * Runtime governance check before AI assist.
 * If AI Governance suite is off → allow (Finance-only tenants).
 * If on and use case killed/paused → block.
 * If on and no register entry → allow but mark ungoverned.
 */
export async function gateAssistUseCase(
  tenantId: string,
  packOrKey: string,
): Promise<UseCaseGateResult> {
  const ent = await loadEntitlements(tenantId);
  if (!hasSuite(ent, "ai_governance")) {
    return { allowed: true, ungoverned: false, useCase: null };
  }

  const key = PACK_USE_CASE_KEY[packOrKey] || packOrKey;
  const db = getDb();
  const useCase = await db.query.aiUseCases.findFirst({
    where: and(eq(aiUseCases.tenantId, tenantId), eq(aiUseCases.key, key)),
  });

  if (!useCase) {
    return { allowed: true, ungoverned: true, useCase: null };
  }

  if (useCase.status === "killed") {
    return {
      allowed: false,
      ungoverned: false,
      useCase,
      code: "use_case_killed",
      reason: `AI use case "${useCase.key}" is killed${useCase.killReason ? `: ${useCase.killReason}` : ""}`,
    };
  }
  if (useCase.status === "paused") {
    return {
      allowed: false,
      ungoverned: false,
      useCase,
      code: "use_case_paused",
      reason: `AI use case "${useCase.key}" is paused by kill/pause control`,
    };
  }
  if (useCase.status === "draft" || useCase.status === "pending_approval") {
    // High-risk must be approved; limited/minimal may run as ungoverned-ish draft with flag
    if (useCase.riskTier === "high" || useCase.riskTier === "prohibited") {
      return {
        allowed: false,
        ungoverned: false,
        useCase,
        code: "use_case_not_approved",
        reason: `High/prohibited-tier use case "${useCase.key}" must be approved before assist`,
      };
    }
  }

  return {
    allowed: true,
    ungoverned: useCase.status !== "approved",
    useCase,
  };
}

export function governanceStamp(gate: UseCaseGateResult) {
  if (!gate.useCase && gate.ungoverned) {
    return {
      ungoverned: true,
      useCaseId: null as string | null,
      useCaseKey: null as string | null,
      riskTier: null as string | null,
      status: null as string | null,
    };
  }
  if (!gate.useCase) {
    return {
      ungoverned: false,
      useCaseId: null as string | null,
      useCaseKey: null as string | null,
      riskTier: null as string | null,
      status: null as string | null,
    };
  }
  return {
    ungoverned: gate.ungoverned,
    useCaseId: gate.useCase.id,
    useCaseKey: gate.useCase.key,
    riskTier: gate.useCase.riskTier,
    status: gate.useCase.status,
  };
}
