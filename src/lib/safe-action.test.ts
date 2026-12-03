import { beforeEach, describe, expect, it, vi } from "vitest";

import { FAILED_MESSAGE, safeAction, TOO_LARGE_MESSAGE } from "@/lib/safe-action";

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("safeAction", () => {
  it("passes a successful result through", async () => {
    expect(await safeAction(async () => ({ success: true as const, data: 1 }))).toEqual({ success: true, data: 1 });
  });

  it("passes the action's own failure through, with its field errors", async () => {
    const failure = { success: false as const, error: "Title is required.", fieldErrors: { title: "Title is required." } };
    expect(await safeAction(async () => failure)).toBe(failure);
  });

  it("turns a thrown error into a failure", async () => {
    expect(await safeAction(async () => Promise.reject(new Error("fetch failed")))).toEqual({
      success: false,
      error: FAILED_MESSAGE,
    });
  });

  it("recognises the request-body limit", async () => {
    const error = new Error("Body exceeded 1 MB limit.\nTo configure the body size limit for Server Actions, see: …");
    expect(await safeAction(async () => Promise.reject(error))).toEqual({ success: false, error: TOO_LARGE_MESSAGE });
  });

  it("handles a throw of something that is not an Error", async () => {
    expect(await safeAction(async () => Promise.reject("boom"))).toEqual({ success: false, error: FAILED_MESSAGE });
  });
});
