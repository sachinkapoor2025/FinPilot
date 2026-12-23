/**
 * Read-only view for a challenger, taken straight from the registers so it does not
 * depend on anything Agent 1 wrote or concluded.
 */
import * as register from "./register-repository.js";
import { findAiSystem } from "./repository.js";
import type { ChallengeSnapshot } from "./agent-contracts.js";

export async function takeChallengeSnapshot(tenantId: string, aiSystemId: string): Promise<ChallengeSnapshot | null> {
  const aiSystem = await findAiSystem(tenantId, aiSystemId);
  if (!aiSystem) return null;
  const [risks, controls, policies, evidence, files] = await Promise.all([
    register.listRisks(tenantId),
    register.listControls(tenantId),
    register.listPolicies(tenantId),
    register.listEvidence(tenantId),
    register.listEvidenceFiles(tenantId),
  ]);
  const applicable = controls.filter((c) => !c.aiSystemIds.length || c.aiSystemIds.includes(aiSystemId));
  const controlIds = new Set(applicable.map((c) => c.id));
  return {
    takenAt: new Date().toISOString(),
    aiSystem,
    risks: risks.filter((r) => r.aiSystemId === aiSystemId),
    controls: applicable,
    policies,
    evidence: evidence
      .filter((e) => e.controlIds.some((c) => controlIds.has(c)))
      .map((e) => ({
        ...e,
        files: files.filter((f) => f.evidenceId === e.id).map(({ version, fileName, sha256 }) => ({ version, fileName, sha256 })),
      })),
  };
}
