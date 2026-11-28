export const TYPE_DELAY_MS = 60;
export const DELETE_DELAY_MS = 30;
export const HOLD_DELAY_MS = 3000;
export const NEXT_MESSAGE_DELAY_MS = 300;

export interface TypingState {
  // Which message is on screen, and how many of its characters.
  index: number;
  length: number;
  isDeleting: boolean;
}

export interface TypingStep {
  state: TypingState;
  // How long to wait before showing the state.
  delay: number;
}

// Types a message, holds it, deletes it and moves to the next one, looping.
export function nextTypingStep(state: TypingState, messages: string[]): TypingStep {
  const { length, isDeleting } = state;
  const index = state.index % messages.length;

  if (isDeleting) {
    if (length > 0) {
      return { state: { index, length: length - 1, isDeleting }, delay: DELETE_DELAY_MS };
    }
    const next = (index + 1) % messages.length;
    return { state: { index: next, length: 0, isDeleting: false }, delay: NEXT_MESSAGE_DELAY_MS };
  }

  if (length < messages[index].length) {
    return { state: { index, length: length + 1, isDeleting }, delay: TYPE_DELAY_MS };
  }
  return { state: { index, length: length - 1, isDeleting: true }, delay: HOLD_DELAY_MS };
}
