export interface Point {
  x: number;
  y: number;
}

// How far a pupil moves from the middle of its eye to look at the target: all the
// way to a near target, and no further than maxDistance toward a far one.
export function getPupilOffset(eyeCenter: Point, target: Point, maxDistance: number): Point {
  const x = target.x - eyeCenter.x;
  const y = target.y - eyeCenter.y;
  const distance = Math.hypot(x, y);
  if (distance <= maxDistance) return { x, y };

  const scale = maxDistance / distance;
  return { x: x * scale, y: y * scale };
}
