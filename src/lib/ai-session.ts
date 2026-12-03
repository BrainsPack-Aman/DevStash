// Whether the free AI fills ran out, remembered until the page reloads, so reopening the New item
// dialog does not ask the server again. Kept outside the component because it outlives it.
let exhausted = false;

export function isAiExhausted(): boolean {
  return exhausted;
}

export function markAiExhausted(): void {
  exhausted = true;
}
