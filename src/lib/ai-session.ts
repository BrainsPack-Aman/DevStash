// Whether the free AI fills ran out, remembered until the page reloads, so reopening the New item
// dialog does not ask the server again. Kept outside the component because it outlives it.
let exhausted = false;
const listeners = new Set<() => void>();

export function isAiExhausted(): boolean {
  return exhausted;
}

function setExhausted(value: boolean): void {
  exhausted = value;
  listeners.forEach((listener) => listener());
}

export function markAiExhausted(): void {
  setExhausted(true);
}

/** Forgets that the fills ran out, after an upgrade to Pro. */
export function resetAiExhausted(): void {
  setExhausted(false);
}

export function subscribeAiExhausted(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
