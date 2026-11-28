// How far a scrolling layer sits from its resting place: zero when its center is
// mid-screen, growing with `speed` as it moves away, and never beyond `limit`.
export function getParallaxOffset(
  layerCenter: number,
  viewportHeight: number,
  speed: number,
  limit: number,
) {
  const offset = (layerCenter - viewportHeight / 2) * speed;
  return Math.max(-limit, Math.min(limit, offset));
}
