import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sendEmail } from "@/lib/email";

const mocks = vi.hoisted(() => ({ send: vi.fn(), apiKey: vi.fn() }));

vi.mock("resend", () => ({
  Resend: class {
    emails = { send: mocks.send };
    constructor(apiKey: string) {
      mocks.apiKey(apiKey);
    }
  },
}));

const email = { to: "a@example.com", subject: "Hi", html: "<p>Hi</p>", text: "Hi" };

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("RESEND_API_KEY", "re_test");
  vi.stubEnv("EMAIL_FROM", "");
  mocks.send.mockResolvedValue({ data: { id: "1" }, error: null });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("sendEmail", () => {
  it("sends through Resend from the test sender by default", async () => {
    await sendEmail(email);

    expect(mocks.apiKey).toHaveBeenCalledWith("re_test");
    expect(mocks.send).toHaveBeenCalledWith({
      from: "DevStash <onboarding@resend.dev>",
      ...email,
    });
  });

  it("uses the configured sender", async () => {
    vi.stubEnv("EMAIL_FROM", "DevStash <no-reply@example.com>");

    await sendEmail(email);

    expect(mocks.send).toHaveBeenCalledWith(
      expect.objectContaining({ from: "DevStash <no-reply@example.com>" }),
    );
  });

  it("throws when Resend rejects the email", async () => {
    mocks.send.mockResolvedValue({
      data: null,
      error: { name: "validation_error", message: "Domain not verified" },
    });

    await expect(sendEmail(email)).rejects.toThrow("Domain not verified");
  });

  it("throws without an API key", async () => {
    vi.stubEnv("RESEND_API_KEY", "");

    await expect(sendEmail(email)).rejects.toThrow("RESEND_API_KEY is not set.");
    expect(mocks.send).not.toHaveBeenCalled();
  });
});
