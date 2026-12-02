import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  limit: vi.fn(),
  resetUsedTokens: vi.fn(),
  slidingWindow: vi.fn(() => "window"),
}));

vi.mock("@upstash/redis", () => ({ Redis: class Redis {} }));
vi.mock("@upstash/ratelimit", () => ({
  Ratelimit: class Ratelimit {
    static slidingWindow = mocks.slidingWindow;
    limit = mocks.limit;
    resetUsedTokens = mocks.resetUsedTokens;
  },
}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": "1.2.3.4, 5.6.7.8" }),
}));

async function load() {
  vi.resetModules();
  return import("@/lib/rate-limit");
}

function configure() {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://example.upstash.io");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "token");
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
  mocks.slidingWindow.mockReturnValue("window");
});

describe("getClientIp", () => {
  it("takes the first x-forwarded-for entry", async () => {
    const { getClientIp } = await load();

    expect(getClientIp(new Headers({ "x-forwarded-for": " 1.2.3.4 , 5.6.7.8" }))).toBe("1.2.3.4");
  });

  it("falls back to x-real-ip, then to unknown", async () => {
    const { getClientIp } = await load();

    expect(getClientIp(new Headers({ "x-real-ip": "9.9.9.9" }))).toBe("9.9.9.9");
    expect(getClientIp(new Headers())).toBe("unknown");
  });
});

describe("checkRateLimit", () => {
  it("allows everything when Upstash is not configured", async () => {
    const { checkRateLimit } = await load();

    expect((await checkRateLimit("login", "1.2.3.4", "a@b.com")).success).toBe(true);
    expect(mocks.limit).not.toHaveBeenCalled();
  });

  it("keys by address, and by lowercase identifier when given", async () => {
    configure();
    mocks.limit.mockResolvedValue({ success: true, remaining: 4, reset: 123 });
    const { checkRateLimit } = await load();

    expect(await checkRateLimit("login", "1.2.3.4", " A@B.com ")).toEqual({
      success: true,
      remaining: 4,
      reset: 123,
    });
    await checkRateLimit("register", "1.2.3.4");

    expect(mocks.limit).toHaveBeenNthCalledWith(1, "1.2.3.4:a@b.com");
    expect(mocks.limit).toHaveBeenNthCalledWith(2, "1.2.3.4");
  });

  it("uses the configured sliding windows", async () => {
    configure();
    mocks.limit.mockResolvedValue({ success: true, remaining: 1, reset: 1 });
    const { checkRateLimit } = await load();

    await checkRateLimit("login", "ip");
    await checkRateLimit("register", "ip");

    expect(mocks.slidingWindow).toHaveBeenCalledWith(5, "15 m");
    expect(mocks.slidingWindow).toHaveBeenCalledWith(3, "1 h");
  });

  it("reports a refused attempt", async () => {
    configure();
    mocks.limit.mockResolvedValue({ success: false, remaining: 0, reset: 999 });
    const { checkRateLimit } = await load();

    expect(await checkRateLimit("login", "ip")).toEqual({ success: false, remaining: 0, reset: 999 });
  });

  it("fails open when Upstash cannot be reached", async () => {
    configure();
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.limit.mockRejectedValue(new Error("network"));
    const { checkRateLimit } = await load();

    expect((await checkRateLimit("login", "ip")).success).toBe(true);
  });
});

describe("checkActionRateLimit", () => {
  it("reads the address from the request headers", async () => {
    configure();
    mocks.limit.mockResolvedValue({ success: true, remaining: 2, reset: 1 });
    const { checkActionRateLimit } = await load();

    await checkActionRateLimit("resendVerification", "a@b.com");

    expect(mocks.limit).toHaveBeenCalledWith("1.2.3.4:a@b.com");
  });
});

describe("resetActionRateLimit", () => {
  it("clears the counter for the address and email", async () => {
    configure();
    const { resetActionRateLimit } = await load();

    await resetActionRateLimit("login", " A@B.com ");

    expect(mocks.resetUsedTokens).toHaveBeenCalledWith("1.2.3.4:a@b.com");
  });

  it("does nothing when Upstash is not configured", async () => {
    const { resetActionRateLimit } = await load();

    await resetActionRateLimit("login", "a@b.com");

    expect(mocks.resetUsedTokens).not.toHaveBeenCalled();
  });

  it("never throws when the reset fails", async () => {
    configure();
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.resetUsedTokens.mockRejectedValue(new Error("network"));
    const { resetActionRateLimit } = await load();

    await expect(resetActionRateLimit("login", "a@b.com")).resolves.toBeUndefined();
  });
});

describe("messages", () => {
  it("rounds the wait up to whole minutes", async () => {
    const { rateLimitMessage, retryAfterSeconds } = await load();

    expect(retryAfterSeconds(1_000 + 90_000, 1_000)).toBe(90);
    expect(rateLimitMessage(1_000 + 90_000, 1_000)).toBe(
      "Too many attempts. Please try again in 2 minutes.",
    );
    expect(rateLimitMessage(1_000 + 20_000, 1_000)).toBe(
      "Too many attempts. Please try again in 1 minute.",
    );
  });

  it("builds a 429 response with Retry-After", async () => {
    const { rateLimitResponse } = await load();
    const response = rateLimitResponse(Date.now() + 120_000);

    expect(response.status).toBe(429);
    expect(Number(response.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(await response.json()).toEqual({
      success: false,
      error: expect.stringMatching(/^Too many attempts\. Please try again in \d+ minutes?\.$/),
      rateLimited: true,
    });
  });
});
