import { describe, expect, it } from "vitest";
import { AML_DISCLAIMER, runAmlInvestigationAssist } from "../services/aml-assist.js";

describe("AML investigation assist", () => {
  it("produces labelled hypotheses and never enables auto-SAR", () => {
    const result = runAmlInvestigationAssist({
      title: "Rapid cash deposits",
      summary: "Multiple sub-threshold cash deposits in 48h",
      customerRef: "CUST-1001",
      alertSource: "TM",
      severity: "high",
      facts: { corridor: "domestic", product: "savings" },
      signals: ["velocity_spike"],
      evidence: [
        {
          label: "Transaction extract",
          content: "5 deposits totaling 9.8L",
          citation: "CBS-TXN-88",
        },
      ],
    });

    expect(result.disclaimer).toBe(AML_DISCLAIMER);
    expect(result.modelProvider).toBe("playbook");
    expect(result.hypotheses.length).toBeGreaterThan(0);
    expect(result.hypotheses.every((h) => h.source === "ai")).toBe(true);
    expect(result.narrativeDraft).toContain("not confirmed");
    expect(result.narrativeDraft).toContain(AML_DISCLAIMER);
    expect(result.playbookProblems.length).toBeGreaterThan(0);
    expect(result.steps.some((s) => s.name === "governance_gate")).toBe(true);
  });
});
