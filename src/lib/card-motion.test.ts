import { describe, expect, it } from "vitest";

import { getDodgeOffset, getFlightOffset } from "@/lib/card-motion";

const card = { x: 200, y: 200 };
const radius = 100;
const maxPush = 60;

describe("getDodgeOffset", () => {
  it("stays put when the pointer is out of range", () => {
    const pointer = { x: card.x + radius, y: card.y };

    expect(getDodgeOffset(card, pointer, radius, maxPush)).toEqual({ x: 0, y: 0 });
  });

  it("slides directly away from the pointer", () => {
    // The pointer is below and to the right, so the card goes up and to the left.
    const { x, y } = getDodgeOffset(card, { x: card.x + 30, y: card.y + 40 }, radius, maxPush);

    expect(x).toBeCloseTo(-18);
    expect(y).toBeCloseTo(-24);
  });

  it("slides further the closer the pointer gets", () => {
    const push = (gap: number) =>
      getDodgeOffset(card, { x: card.x - gap, y: card.y }, radius, maxPush).x;

    expect(push(10)).toBeGreaterThan(push(50));
    expect(push(10)).toBeLessThanOrEqual(maxPush);
  });

  it("moves up by the full push when the pointer is on its center", () => {
    expect(getDodgeOffset(card, card, radius, maxPush)).toEqual({ x: 0, y: -maxPush });
  });
});

describe("getFlightOffset", () => {
  it("reaches from the card's center to the box's center", () => {
    const box = { x: 500, y: 80 };
    const { x, y } = getFlightOffset(card, box);

    expect({ x: card.x + x, y: card.y + y }).toEqual(box);
  });
});
