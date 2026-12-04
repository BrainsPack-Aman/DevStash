import { hash } from "bcryptjs";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EmailNotVerifiedError, RateLimitedError, verifyCredentials } from "@/lib/credentials";
import { findUserByEmail } from "@/lib/db/users";
import { checkRateLimit, resetActionRateLimit } from "@/lib/rate-limit";

// next-auth itself only loads inside Next.js, so only the error class is stood in.
vi.mock("next-auth", () => ({ CredentialsSignin: class CredentialsSignin extends Error {} }));
vi.mock("@/lib/db/users", () => ({ findUserByEmail: vi.fn() }));
vi.mock("@/lib/rate-limit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/rate-limit")>()),
  checkRateLimit: vi.fn(),
  resetActionRateLimit: vi.fn(),
}));

// A low cost keeps the test fast; compare reads the cost from the hash.
const hashedPassword = await hash("password123", 4);
const user = {
  id: "u1",
  name: "Test",
  email: "test@test.com",
  image: null,
  hashedPassword,
  emailVerified: new Date(),
};

describe("verifyCredentials", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(findUserByEmail).mockResolvedValue(user);
    vi.mocked(checkRateLimit).mockResolvedValue({ success: true, remaining: 4, reset: 0 });
  });

  describe("rate limit", () => {
    const request = new Request("http://localhost/api/auth/callback/credentials", {
      headers: { "x-forwarded-for": "203.0.113.9" },
    });

    it("counts the attempt by address and email, from the request headers", async () => {
      await verifyCredentials({ email: " Test@Test.com ", password: "wrong-password" }, request);

      expect(checkRateLimit).toHaveBeenCalledWith("login", "203.0.113.9", "test@test.com");
      expect(resetActionRateLimit).not.toHaveBeenCalled();
    });

    it("refuses without checking the password or the database once the limit is reached", async () => {
      vi.mocked(checkRateLimit).mockResolvedValue({ success: false, remaining: 0, reset: Date.now() + 60_000 });

      await expect(
        verifyCredentials({ email: user.email, password: "password123" }, request),
      ).rejects.toBeInstanceOf(RateLimitedError);
      expect(findUserByEmail).not.toHaveBeenCalled();
    });

    it("clears the count after the right password", async () => {
      await verifyCredentials({ email: user.email, password: "password123" }, request);

      expect(resetActionRateLimit).toHaveBeenCalledWith("login", user.email);
    });
  });

  it("returns the user, without the hash, for the right password", async () => {
    const result = await verifyCredentials({ email: " Test@Test.com ", password: "password123" });

    expect(findUserByEmail).toHaveBeenCalledWith("test@test.com");
    expect(result).toEqual({ id: "u1", name: "Test", email: "test@test.com", image: null });
  });

  it("rejects a wrong password", async () => {
    expect(await verifyCredentials({ email: user.email, password: "wrong-password" })).toBeNull();
  });

  it("rejects an unknown email", async () => {
    vi.mocked(findUserByEmail).mockResolvedValue(null);

    expect(await verifyCredentials({ email: user.email, password: "password123" })).toBeNull();
  });

  it("rejects an account that has no password", async () => {
    vi.mocked(findUserByEmail).mockResolvedValue({ ...user, hashedPassword: null });

    expect(await verifyCredentials({ email: user.email, password: "password123" })).toBeNull();
  });

  it("refuses an unverified account that gives the right password", async () => {
    vi.mocked(findUserByEmail).mockResolvedValue({ ...user, emailVerified: null });

    const attempt = verifyCredentials({ email: user.email, password: "password123" });

    await expect(attempt).rejects.toBeInstanceOf(EmailNotVerifiedError);
    await expect(attempt).rejects.toMatchObject({ code: "email_not_verified" });
  });

  it("does not reveal that an account is unverified to a wrong password", async () => {
    vi.mocked(findUserByEmail).mockResolvedValue({ ...user, emailVerified: null });

    expect(await verifyCredentials({ email: user.email, password: "wrong-password" })).toBeNull();
  });

  it.each([
    ["nothing", undefined],
    ["no password", { email: "test@test.com" }],
    ["an empty password", { email: "test@test.com", password: "" }],
    ["a bad email", { email: "test", password: "password123" }],
  ])("rejects %s without querying the database", async (_case, credentials) => {
    expect(await verifyCredentials(credentials)).toBeNull();
    expect(findUserByEmail).not.toHaveBeenCalled();
  });
});
