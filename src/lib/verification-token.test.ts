import { describe, expect, it } from "vitest";

import { cooldownThreshold, createToken, hashToken } from "@/lib/verification-token";

const now = new Date("2026-01-01T12:00:00Z");

describe("createToken", () => {
  it("makes a long URL-safe token and stores only its hash", () => {
    const { token, tokenHash } = createToken(now);

    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(tokenHash).toBe(hashToken(token));
    expect(tokenHash).not.toContain(token);
  });

  it("makes a different token each time", () => {
    expect(createToken(now).token).not.toBe(createToken(now).token);
  });

  it("expires after 24 hours", () => {
    expect(createToken(now).expires).toEqual(new Date("2026-01-02T12:00:00Z"));
  });
});

describe("hashToken", () => {
  it("is a SHA-256 hex digest", () => {
    expect(hashToken("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});

describe("cooldownThreshold", () => {
  const later = (seconds: number) => new Date(now.getTime() + seconds * 1000);

  it("counts a token as recent for a minute", () => {
    const { expires } = createToken(now);

    expect(expires > cooldownThreshold(later(59))).toBe(true);
    expect(expires > cooldownThreshold(later(60))).toBe(false);
  });
});
