// The visitor's "reduce motion" system setting, for animations driven by script.
const QUERY = "(prefers-reduced-motion: reduce)";

export const prefersReducedMotion = () => window.matchMedia(QUERY).matches;

export function subscribeToReducedMotion(callback: () => void) {
  const query = window.matchMedia(QUERY);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}
