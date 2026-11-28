import { describe, expect, it } from "vitest";

import {
  DELETE_DELAY_MS,
  HOLD_DELAY_MS,
  NEXT_MESSAGE_DELAY_MS,
  nextTypingStep,
  TYPE_DELAY_MS,
} from "@/lib/typewriter";

const messages = ["Hi", "Bye"];

describe("nextTypingStep", () => {
  it("types one more character", () => {
    expect(nextTypingStep({ index: 1, length: 1, isDeleting: false }, messages)).toEqual({
      state: { index: 1, length: 2, isDeleting: false },
      delay: TYPE_DELAY_MS,
    });
  });

  it("holds a full message before deleting it", () => {
    expect(nextTypingStep({ index: 0, length: 2, isDeleting: false }, messages)).toEqual({
      state: { index: 0, length: 1, isDeleting: true },
      delay: HOLD_DELAY_MS,
    });
  });

  it("deletes one character at a time", () => {
    expect(nextTypingStep({ index: 0, length: 1, isDeleting: true }, messages)).toEqual({
      state: { index: 0, length: 0, isDeleting: true },
      delay: DELETE_DELAY_MS,
    });
  });

  it("moves to the next message once the text is gone", () => {
    expect(nextTypingStep({ index: 0, length: 0, isDeleting: true }, messages)).toEqual({
      state: { index: 1, length: 0, isDeleting: false },
      delay: NEXT_MESSAGE_DELAY_MS,
    });
  });

  it("returns to the first message after the last", () => {
    expect(nextTypingStep({ index: 1, length: 0, isDeleting: true }, messages).state.index).toBe(0);
  });

  it("copes with the list getting shorter", () => {
    expect(nextTypingStep({ index: 3, length: 0, isDeleting: false }, messages).state).toEqual({
      index: 1,
      length: 1,
      isDeleting: false,
    });
  });
});
