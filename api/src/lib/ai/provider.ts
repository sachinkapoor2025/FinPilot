/** LLM provider abstraction. The model gets text in and returns JSON: no tools, no database, no shell. */
export interface AiProvider {
  readonly name: string;
  readonly model: string;
  generateJson(system: string, user: string): Promise<unknown>;
}

class OpenAiProvider implements AiProvider {
  readonly name = "openai";
  constructor(private readonly key: string, readonly model: string) {}

  async generateJson(system: string, user: string) {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { authorization: `Bearer ${this.key}`, "content-type": "application/json" },
      body: JSON.stringify({
        model: this.model,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
      // API Gateway gives up at 29s.
      signal: AbortSignal.timeout(25_000),
    });
    // The response body can echo request details, so only the status is reported.
    if (!res.ok) throw new Error(`OpenAI request failed (HTTP ${res.status})`);
    const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    return JSON.parse(json.choices?.[0]?.message?.content ?? "") as unknown;
  }
}

let override: AiProvider | null | undefined;

/** Tests only. */
export const setAiProvider = (provider: AiProvider | null | undefined) => {
  override = provider;
};

export function getAiProvider(): AiProvider | null {
  if (override !== undefined) return override;
  const key = process.env.OPENAI_API_KEY?.trim();
  return key ? new OpenAiProvider(key, process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini") : null;
}
