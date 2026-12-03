import { beforeEach, describe, expect, it, vi } from "vitest";

import { askGroq, DEFAULT_GROQ_MODEL } from "@/lib/ai/groq";

const options = {
  system: "system",
  user: "user",
  schemaName: "thing",
  jsonSchema: { type: "object" },
  parse: (value: unknown) => (typeof value === "object" && value !== null && "ok" in value ? (value as { ok: boolean }) : null),
  apiKey: "test-key",
};

function reply(content: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }), {
    status: 200,
    headers: { "content-type": "application/json" },
    ...init,
  });
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  delete process.env.GROQ_API_KEY;
  delete process.env.GROQ_MODEL;
});

describe("askGroq", () => {
  it("returns the parsed answer", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(reply({ ok: true }));
    expect(await askGroq({ ...options, fetchImpl })).toEqual({ ok: true, data: { ok: true } });
  });

  it("sends the key, the strict schema and the default model to Groq's endpoint", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(reply({ ok: true }));
    await askGroq({ ...options, fetchImpl });

    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect(init.headers.authorization).toBe("Bearer test-key");

    const body = JSON.parse(init.body);
    expect(body.model).toBe(DEFAULT_GROQ_MODEL);
    expect(body.response_format).toEqual({
      type: "json_schema",
      json_schema: { name: "thing", strict: true, schema: { type: "object" } },
    });
    expect(body.messages).toEqual([
      { role: "system", content: "system" },
      { role: "user", content: "user" },
    ]);
    expect(body.reasoning_effort).toBe("low");
    expect(body.include_reasoning).toBe(false);
  });

  it("reads the key and the model from the environment", async () => {
    process.env.GROQ_API_KEY = "env-key";
    process.env.GROQ_MODEL = "some/other-model";
    const fetchImpl = vi.fn().mockResolvedValue(reply({ ok: true }));
    await askGroq({ ...options, apiKey: undefined, fetchImpl });

    const [, init] = fetchImpl.mock.calls[0];
    expect(init.headers.authorization).toBe("Bearer env-key");
    const body = JSON.parse(init.body);
    expect(body.model).toBe("some/other-model");
    // Reasoning settings are only valid on the gpt-oss models.
    expect(body).not.toHaveProperty("reasoning_effort");
    expect(body).not.toHaveProperty("include_reasoning");
  });

  it("is unavailable without a key, and does not call out", async () => {
    const fetchImpl = vi.fn();
    expect(await askGroq({ ...options, apiKey: undefined, fetchImpl })).toEqual({ ok: false, reason: "unavailable" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it.each([401, 403, 404])("treats %i as unavailable and logs it without the key", async (status) => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response("{}", { status }));
    expect(await askGroq({ ...options, fetchImpl })).toEqual({ ok: false, reason: "unavailable" });
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("test-key");
  });

  it("reports a 429 as rate-limited", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response("{}", { status: 429, headers: { "retry-after": "20" } }));
    expect(await askGroq({ ...options, fetchImpl })).toEqual({ ok: false, reason: "rate-limited" });
  });

  it.each([400, 500, 503])("reports a %i as failed", async (status) => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response("{}", { status }));
    expect(await askGroq({ ...options, fetchImpl })).toEqual({ ok: false, reason: "failed" });
  });

  it("reports a network error or timeout as failed instead of throwing", async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new DOMException("timed out", "TimeoutError"));
    expect(await askGroq({ ...options, fetchImpl })).toEqual({ ok: false, reason: "failed" });
  });

  it("reports an answer that is not JSON, has no content or fails the check as failed", async () => {
    const notJson = new Response(JSON.stringify({ choices: [{ message: { content: "not json" } }] }), { status: 200 });
    expect(await askGroq({ ...options, fetchImpl: vi.fn().mockResolvedValue(notJson) })).toEqual({ ok: false, reason: "failed" });

    const noContent = new Response(JSON.stringify({ choices: [] }), { status: 200 });
    expect(await askGroq({ ...options, fetchImpl: vi.fn().mockResolvedValue(noContent) })).toEqual({ ok: false, reason: "failed" });

    expect(await askGroq({ ...options, fetchImpl: vi.fn().mockResolvedValue(reply({ other: 1 })) })).toEqual({
      ok: false,
      reason: "failed",
    });
  });
});
