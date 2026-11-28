import type { Point } from "@/lib/eye-tracking";

// How far a card slides away from the pointer: not at all from `radius` outward,
// and up to maxPush as the pointer closes in on its center.
export function getDodgeOffset(
  cardCenter: Point,
  pointer: Point,
  radius: number,
  maxPush: number,
): Point {
  const x = cardCenter.x - pointer.x;
  const y = cardCenter.y - pointer.y;
  const distance = Math.hypot(x, y);
  if (distance >= radius) return { x: 0, y: 0 };
  // Dead center has no direction to flee in, so go up.
  if (distance === 0) return { x: 0, y: -maxPush };

  const scale = (maxPush * (1 - distance / radius)) / distance;
  return { x: x * scale, y: y * scale };
}

// How far a card travels for its center to land on the box.
export function getFlightOffset(cardCenter: Point, boxCenter: Point): Point {
  return { x: boxCenter.x - cardCenter.x, y: boxCenter.y - cardCenter.y };
}
