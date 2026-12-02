import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CHECK_INTERVAL_MS, MAX_TIMED_CHECKS, watchVerification } from "@/lib/watch-verification";

function fakeDocument() {
  let listener: (() => void) | null = null;
  return {
    visibilityState: "visible" as DocumentVisibilityState,
    addEventListener: (_type: string, added: EventListenerOrEventListenerObject) => {
      listener = added as () => void;
    },
    removeEventListener: () => {
      listener = null;
    },
    show(state: DocumentVisibilityState) {
      this.visibilityState = state;
      listener?.();
    },
  };
}

// Lets pending checks finish, then moves the clock on.
const wait = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("watchVerification", () => {
  it("checks at once and then on the interval until verified", async () => {
    const check = vi.fn().mockResolvedValue(false);
    const onVerified = vi.fn();
    watchVerification(check, onVerified, fakeDocument());

    await wait();
    expect(check).toHaveBeenCalledTimes(1);
    expect(onVerified).not.toHaveBeenCalled();

    check.mockResolvedValue(true);
    await wait(CHECK_INTERVAL_MS);
    await wait(CHECK_INTERVAL_MS * 3);

    expect(onVerified).toHaveBeenCalledTimes(1);
    expect(check).toHaveBeenCalledTimes(2);
  });

  it("waits while the tab is hidden and checks as soon as it is shown", async () => {
    const doc = fakeDocument();
    doc.visibilityState = "hidden";
    const check = vi.fn().mockResolvedValue(true);
    const onVerified = vi.fn();
    watchVerification(check, onVerified, doc);

    await wait(CHECK_INTERVAL_MS * 3);
    expect(check).not.toHaveBeenCalled();

    doc.show("visible");
    await wait();
    expect(onVerified).toHaveBeenCalledTimes(1);
  });

  it("does nothing more once stopped, even for a check already running", async () => {
    let finish: (verified: boolean) => void = () => {};
    const check = vi.fn(() => new Promise<boolean>((resolve) => (finish = resolve)));
    const onVerified = vi.fn();
    const stop = watchVerification(check, onVerified, fakeDocument());

    stop();
    finish(true);
    await wait(CHECK_INTERVAL_MS * 3);

    expect(onVerified).not.toHaveBeenCalled();
    expect(check).toHaveBeenCalledTimes(1);
  });

  it("does not start a check while one is running", async () => {
    const check = vi.fn(() => new Promise<boolean>(() => {}));
    watchVerification(check, vi.fn(), fakeDocument());

    await wait(CHECK_INTERVAL_MS * 3);

    expect(check).toHaveBeenCalledTimes(1);
  });

  it("tries again after a failed check", async () => {
    const check = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(true);
    const onVerified = vi.fn();
    watchVerification(check, onVerified, fakeDocument());

    await wait(CHECK_INTERVAL_MS);

    expect(onVerified).toHaveBeenCalledTimes(1);
  });

  it("stops the timed checks after the limit, but still checks on return", async () => {
    const doc = fakeDocument();
    const check = vi.fn().mockResolvedValue(false);
    watchVerification(check, vi.fn(), doc);

    await wait(CHECK_INTERVAL_MS * (MAX_TIMED_CHECKS + 5));
    expect(check).toHaveBeenCalledTimes(MAX_TIMED_CHECKS + 1);

    doc.show("visible");
    await wait();
    expect(check).toHaveBeenCalledTimes(MAX_TIMED_CHECKS + 2);
  });
});
