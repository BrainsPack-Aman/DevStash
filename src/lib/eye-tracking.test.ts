import { describe, expect, it } from "vitest";

import { getPupilOffset } from "@/lib/eye-tracking";

const eye = { x: 100, y: 100 };
const reach = 50;

describe("getPupilOffset", () => {
  it("stays in the middle when the target is on the eye's center", () => {
    expect(getPupilOffset(eye, eye, reach)).toEqual({ x: 0, y: 0 });
  });

  it("goes straight to a target within reach", () => {
    const target = { x: eye.x + 10, y: eye.y - 20 };

    expect(getPupilOffset(eye, target, reach)).toEqual({ x: 10, y: -20 });
  });

  it("stops at its reach toward a far target", () => {
    const { x, y } = getPupilOffset(eye, { x: 900, y: 700 }, reach);

    expect(Math.hypot(x, y)).toBeCloseTo(reach);
  });

  it("keeps the direction of a far target", () => {
    // 300 left and 400 down is the same direction as 30 left and 40 down.
    const { x, y } = getPupilOffset(eye, { x: eye.x - 300, y: eye.y + 400 }, reach);

    expect(x).toBeCloseTo(-30);
    expect(y).toBeCloseTo(40);
  });
});
