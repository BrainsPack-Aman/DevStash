import { afterEach, describe, expect, it, vi } from "vitest";

import { getAppUrl } from "@/lib/app-url";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("getAppUrl", () => {
  it("returns APP_URL", () => {
    vi.stubEnv("APP_URL", "https://devstash.example.com");

    expect(getAppUrl()).toBe("https://devstash.example.com");
  });

  it("falls back to localhost outside production", () => {
    vi.stubEnv("APP_URL", "");

    expect(getAppUrl()).toBe("http://localhost:3000");
  });

  it("requires APP_URL in production", () => {
    vi.stubEnv("APP_URL", "");
    vi.stubEnv("NODE_ENV", "production");

    expect(() => getAppUrl()).toThrow("APP_URL is not set.");
  });
});
