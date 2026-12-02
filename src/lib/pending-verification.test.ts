import { beforeEach, describe, expect, it, vi } from "vitest";

import { getPendingEmail, setPendingEmail } from "@/lib/pending-verification";

const jar = vi.hoisted(() => ({ get: vi.fn(), set: vi.fn() }));

vi.mock("next/headers", () => ({ cookies: async () => jar }));

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("AUTH_SECRET", "test-secret");
});

/** What setPendingEmail stored, so the tests read back a genuine signed value. */
async function signedValue(email: string): Promise<string> {
  await setPendingEmail(email);
  return jar.set.mock.calls[0][1] as string;
}

describe("setPendingEmail", () => {
  it("stores the signed email in a cookie scripts cannot read, for a day", async () => {
    await setPendingEmail("a@example.com");

    expect(jar.set).toHaveBeenCalledWith(
      "devstash-pending-email",
      expect.stringMatching(/^a@example\.com\.[\w-]+$/),
      expect.objectContaining({ httpOnly: true, sameSite: "lax", maxAge: 86400, path: "/" }),
    );
  });
});

describe("getPendingEmail", () => {
  it("returns the stored email in lowercase", async () => {
    jar.get.mockReturnValue({ value: await signedValue("A@Example.com") });

    expect(await getPendingEmail()).toBe("a@example.com");
    expect(jar.get).toHaveBeenCalledWith("devstash-pending-email");
  });

  it.each([
    ["no cookie", undefined],
    ["a value that is not an email", { value: "<script>" }],
    ["an email without a signature", { value: "a@example.com" }],
    ["an email with a made-up signature", { value: "a@example.com.forged" }],
  ])("returns null for %s", async (_case, cookie) => {
    jar.get.mockReturnValue(cookie);

    expect(await getPendingEmail()).toBeNull();
  });

  it("returns null when the email was swapped for another one", async () => {
    const value = await signedValue("a@example.com");
    jar.get.mockReturnValue({ value: value.replace("a@example.com", "b@example.com") });

    expect(await getPendingEmail()).toBeNull();
  });

  it("returns null when the secret has changed", async () => {
    const value = await signedValue("a@example.com");
    vi.stubEnv("AUTH_SECRET", "another-secret");
    jar.get.mockReturnValue({ value });

    expect(await getPendingEmail()).toBeNull();
  });
});
