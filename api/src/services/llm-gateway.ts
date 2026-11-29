/**
 * Optional external LLM gateway. Without OPENAI_API_KEY, callers keep playbook output.
 * Never used to auto-file SAR or bypass human approval.
 */
export async function enrichNarrativeWithLlm(input: {
  baseNarrative: string;
  title: string;
  evidenceSummary: string;
}): Promise<{ narrative: string; modelProvider: string; modelId: string; usedLlm: boolean }> {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) {
    return {
      narrative: input.baseNarrative,
      modelProvider: "playbook",
      modelId: "finpilot-aml-playbook-v1",
      usedLlm: false,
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
      };
    }
    return {
      narrative: `${content}\n\n_Enriched via optional LLM gateway. Still suggestion-only; no auto-SAR._`,
      modelProvider: "openai",
      modelId: model,
      usedLlm: true,
    };
  } catch {
    return {
      narrative: input.baseNarrative,
      modelProvider: "playbook",
      modelId: "finpilot-aml-playbook-v1",
      usedLlm: false,
    };
  }
}
