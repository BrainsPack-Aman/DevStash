import { beforeEach, describe, expect, it, vi } from "vitest";

import { getPendingEmail, setPendingEmail } from "@/lib/pending-verification";

const jar = vi.hoisted(() => ({ get: vi.fn(), set: vi.fn() }));

vi.mock("next/headers", () => ({ cookies: async () => jar }));

beforeEach(() => {
  vi.resetAllMocks();
});

describe("setPendingEmail", () => {
  it("stores the email in a cookie scripts cannot read, for a day", async () => {
    await setPendingEmail("a@example.com");

    expect(jar.set).toHaveBeenCalledWith(
      "devstash-pending-email",
      "a@example.com",
      expect.objectContaining({ httpOnly: true, sameSite: "lax", maxAge: 86400, path: "/" }),
    );
  });
});

describe("getPendingEmail", () => {
  it("returns the stored email in lowercase", async () => {
    jar.get.mockReturnValue({ value: "A@Example.com" });

    expect(await getPendingEmail()).toBe("a@example.com");
    expect(jar.get).toHaveBeenCalledWith("devstash-pending-email");
  });

  it.each([
    ["no cookie", undefined],
    ["a value that is not an email", { value: "<script>" }],
  ])("returns null for %s", async (_case, cookie) => {
    jar.get.mockReturnValue(cookie);

    expect(await getPendingEmail()).toBeNull();
  });
});
