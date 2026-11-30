import { createHash } from "node:crypto";

export type ModelGovernance = {
  narrative: string;
  modelProvider: string;
  modelId: string;
  usedLlm: boolean;
  promptHash: string;
  policyVersion: string;
  suggestionOnly: true;
  noAutoSar: true;
};

const POLICY_VERSION = "finpilot-ai-gov-v1";

function hashPrompt(parts: string[]): string {
  return createHash("sha256").update(parts.join("\n---\n")).digest("hex").slice(0, 16);
}

/**
 * Optional external LLM gateway. Without OPENAI_API_KEY, callers keep playbook output.
 * Never used to auto-file SAR or bypass human approval.
 * Always returns model-governance metadata for audit / exam evidence.
 */
export async function enrichNarrativeWithLlm(input: {
  baseNarrative: string;
  title: string;
  evidenceSummary: string;
}): Promise<ModelGovernance> {
  const promptHash = hashPrompt([
    POLICY_VERSION,
    input.title,
    input.evidenceSummary,
    input.baseNarrative,
  ]);
  const baseGov = {
    promptHash,
    policyVersion: POLICY_VERSION,
    suggestionOnly: true as const,
    noAutoSar: true as const,
  };

  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) {
    return {
      narrative: input.baseNarrative,
      modelProvider: "playbook",
      modelId: "finpilot-aml-playbook-v1",
      usedLlm: false,
      ...baseGov,
    };
  }

  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  const system =
    "You are FinPilot AML narrative assistant. Rewrite the draft for clarity. Label hypotheses as unconfirmed. Never instruct auto-filing a SAR. Keep citations.";
  const user = `Case: ${input.title}\nEvidence:\n${input.evidenceSummary}\n\nDraft:\n${input.baseNarrative}`;

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        authorization: `Bearer ${key}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    });
    if (!res.ok) {
      return {
        narrative: input.baseNarrative,
        modelProvider: "playbook",
        modelId: "finpilot-aml-playbook-v1",
        usedLlm: false,
        ...baseGov,
      };
    }
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = json.choices?.[0]?.message?.content?.trim();
    if (!content) {
      return {
        narrative: input.baseNarrative,
        modelProvider: "playbook",
        modelId: "finpilot-aml-playbook-v1",
        usedLlm: false,
        ...baseGov,
      };
    }
    return {
      narrative: `${content}\n\n_Enriched via optional LLM gateway. Still suggestion-only; no auto-SAR._`,
      modelProvider: "openai",
      modelId: model,
      usedLlm: true,
      ...baseGov,
    };
  } catch {
    return {
      narrative: input.baseNarrative,
      modelProvider: "playbook",
      modelId: "finpilot-aml-playbook-v1",
      usedLlm: false,
      ...baseGov,
    };
  }
}
