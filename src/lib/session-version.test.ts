import { beforeEach, describe, expect, it, vi } from "vitest";

import { findSessionVersion } from "@/lib/db/users";
import { checkSessionToken, forgetSessionVersion } from "@/lib/session-version";

vi.mock("@/lib/db/users", () => ({ findSessionVersion: vi.fn() }));

beforeEach(() => {
  vi.resetAllMocks();
  forgetSessionVersion("u1");
});

describe("checkSessionToken", () => {
  it("stamps a new sign-in with the user's current version", async () => {
    vi.mocked(findSessionVersion).mockResolvedValue(3);

    expect(await checkSessionToken({ sub: "u1" }, "u1", true)).toEqual({ sub: "u1", sessionVersion: 3 });
  });

  it("keeps a session whose version is still current", async () => {
    vi.mocked(findSessionVersion).mockResolvedValue(3);

    const token = { sub: "u1", sessionVersion: 3 };
    expect(await checkSessionToken(token, undefined, false)).toBe(token);
  });

  it("ends a session issued before the password was changed", async () => {
    vi.mocked(findSessionVersion).mockResolvedValue(4);

    expect(await checkSessionToken({ sub: "u1", sessionVersion: 3 }, undefined, false)).toBeNull();
  });

  it("keeps a session that is newer than the kept answer, after asking the database again", async () => {
    vi.mocked(findSessionVersion).mockResolvedValueOnce(0).mockResolvedValueOnce(1);

    // The kept answer is version 0; the user then changed the password elsewhere and signed in again.
    await checkSessionToken({ sub: "u1", sessionVersion: 0 }, undefined, false, 1_000);
    const token = { sub: "u1", sessionVersion: 1 };
    expect(await checkSessionToken(token, undefined, false, 2_000)).toBe(token);
    expect(findSessionVersion).toHaveBeenCalledTimes(2);
  });

  it("ends an old session once the database has moved past its version", async () => {
    vi.mocked(findSessionVersion).mockResolvedValueOnce(0).mockResolvedValueOnce(1);

    await checkSessionToken({ sub: "u1", sessionVersion: 0 }, undefined, false, 1_000);
    expect(await checkSessionToken({ sub: "u1", sessionVersion: 0 }, undefined, false, 20_000)).toBeNull();
  });

  it("treats a session from before versions existed as version 0", async () => {
    vi.mocked(findSessionVersion).mockResolvedValue(0);
    expect(await checkSessionToken({ sub: "u1" }, undefined, false)).toEqual({ sub: "u1" });

    forgetSessionVersion("u1");
    vi.mocked(findSessionVersion).mockResolvedValue(1);
    expect(await checkSessionToken({ sub: "u1" }, undefined, false)).toBeNull();
  });

  it("ends the session of a deleted user", async () => {
    vi.mocked(findSessionVersion).mockResolvedValue(null);

    expect(await checkSessionToken({ sub: "u1", sessionVersion: 0 }, undefined, false)).toBeNull();
  });

  it("ends a session that has no user id", async () => {
    expect(await checkSessionToken({}, undefined, false)).toBeNull();
    expect(findSessionVersion).not.toHaveBeenCalled();
  });

  it("asks the database once within the cache window, and again after it or after a change", async () => {
    vi.mocked(findSessionVersion).mockResolvedValue(1);
    const token = { sub: "u1", sessionVersion: 1 };

    await checkSessionToken(token, undefined, false, 1_000);
    await checkSessionToken(token, undefined, false, 5_000);
    expect(findSessionVersion).toHaveBeenCalledTimes(1);

    await checkSessionToken(token, undefined, false, 20_000);
    expect(findSessionVersion).toHaveBeenCalledTimes(2);

    forgetSessionVersion("u1");
    await checkSessionToken(token, undefined, false, 20_500);
    expect(findSessionVersion).toHaveBeenCalledTimes(3);
  });
});
