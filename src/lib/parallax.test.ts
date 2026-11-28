import { describe, expect, it } from "vitest";

import { getParallaxOffset } from "@/lib/parallax";

const screen = 800;
const middle = screen / 2;
const limit = 60;

describe("getParallaxOffset", () => {
  it("rests when the layer is mid-screen", () => {
    expect(getParallaxOffset(middle, screen, 0.2, limit)).toBe(0);
  });

  it("moves with the distance from mid-screen, in the speed's direction", () => {
    expect(getParallaxOffset(middle + 100, screen, 0.2, limit)).toBeCloseTo(20);
    expect(getParallaxOffset(middle + 100, screen, -0.2, limit)).toBeCloseTo(-20);
  });

  it("stops at the limit", () => {
    expect(getParallaxOffset(middle + 5000, screen, 0.2, limit)).toBe(limit);
    expect(getParallaxOffset(middle - 5000, screen, 0.2, limit)).toBe(-limit);
  });
});
