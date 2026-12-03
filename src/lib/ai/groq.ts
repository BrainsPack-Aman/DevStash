/**
 * A small client for Groq's OpenAI-compatible chat endpoint. It asks for a JSON answer in a fixed
 * schema and never throws: every failure becomes a `reason`, so the form can quietly fall back
 * to its rule-based guess.
 */

const ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";

/** Groq retires models now and then, so the name can be changed without a deploy of new code. */
export const DEFAULT_GROQ_MODEL = "openai/gpt-oss-20b";

const DEFAULT_TIMEOUT_MS = 8000;

export type GroqFailure = "unavailable" | "rate-limited" | "failed";
export type GroqResult<T> = { ok: true; data: T } | { ok: false; reason: GroqFailure };

export interface AskGroqOptions<T> {
  system: string;
  user: string;
  /** The name Groq shows for the schema, and the JSON schema itself (strict mode). */
  schemaName: string;
  jsonSchema: Record<string, unknown>;
  /** Checks and cleans the parsed JSON; null means the answer is not usable. */
  parse: (value: unknown) => T | null;
  // Overridable for tests.
  apiKey?: string;
  model?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

/** The `reasoning_effort` and `include_reasoning` settings exist only on the gpt-oss models. */
function reasoningSettings(model: string): Record<string, unknown> {
  return model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low", include_reasoning: false } : {};
}

export async function askGroq<T>(options: AskGroqOptions<T>): Promise<GroqResult<T>> {
  const apiKey = options.apiKey ?? process.env.GROQ_API_KEY;
  if (!apiKey) return { ok: false, reason: "unavailable" };

  const model = options.model ?? (process.env.GROQ_MODEL || DEFAULT_GROQ_MODEL);
  const doFetch = options.fetchImpl ?? fetch;

  let response: Response;
  try {
    response = await doFetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: options.system },
          { role: "user", content: options.user },
        ],
        temperature: 0.2,
        max_completion_tokens: 1000,
        response_format: {
          type: "json_schema",
          json_schema: { name: options.schemaName, strict: true, schema: options.jsonSchema },
        },
        ...reasoningSettings(model),
      }),
      signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    });
  } catch {
    // A timeout or a network failure.
    return { ok: false, reason: "failed" };
  }

  if (response.status === 429) return { ok: false, reason: "rate-limited" };
  if (response.status === 401 || response.status === 403 || response.status === 404) {
    // A wrong key or a retired model: the operator has to act, the user sees nothing.
    console.error(`Groq refused the request (${response.status}). Check GROQ_API_KEY and GROQ_MODEL.`);
    return { ok: false, reason: "unavailable" };
  }
  if (!response.ok) {
    console.error(`Groq answered ${response.status}.`);
    return { ok: false, reason: "failed" };
  }

  try {
    const body = (await response.json()) as { choices?: { message?: { content?: unknown } }[] };
    const content = body.choices?.[0]?.message?.content;
    if (typeof content !== "string") return { ok: false, reason: "failed" };

    const data = options.parse(JSON.parse(content));
    return data === null ? { ok: false, reason: "failed" } : { ok: true, data };
  } catch {
    return { ok: false, reason: "failed" };
  }
}
