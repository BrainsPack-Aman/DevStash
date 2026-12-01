import { describe, expect, it } from "vitest";

import { AUTH_TIPS, nextTipIndex } from "@/lib/auth-tips";

describe("nextTipIndex", () => {
  it("never returns the current tip", () => {
    for (const value of [0, 0.25, 0.5, 0.999]) {
      for (let current = 0; current < 5; current++) {
        const next = nextTipIndex(current, 5, () => value);
        expect(next).not.toBe(current);
        expect(next).toBeGreaterThanOrEqual(0);
        expect(next).toBeLessThan(5);
      }
    }
  });

  it("can reach every other tip", () => {
    const reached = new Set([0, 0.2, 0.4, 0.6, 0.8].map((value) => nextTipIndex(0, 6, () => value)));
    expect(reached).toEqual(new Set([1, 2, 3, 4, 5]));
  });

  it("stays on the only tip when there is one", () => {
    expect(nextTipIndex(0, 1)).toBe(0);
  });
});

describe("AUTH_TIPS", () => {
  it("has facts and jokes, all short and unique", () => {
    const texts = AUTH_TIPS.map((tip) => tip.text);
    expect(new Set(texts).size).toBe(texts.length);
    expect(AUTH_TIPS.some((tip) => tip.kind === "fact")).toBe(true);
    expect(AUTH_TIPS.some((tip) => tip.kind === "joke")).toBe(true);
    for (const text of texts) {
      expect(text.length).toBeLessThanOrEqual(90);
    }
  });
});
