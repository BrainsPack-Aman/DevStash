import { hash } from "bcryptjs";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EmailNotVerifiedError, verifyCredentials } from "@/lib/credentials";
import { findUserByEmail } from "@/lib/db/users";

// next-auth itself only loads inside Next.js, so only the error class is stood in.
vi.mock("next-auth", () => ({ CredentialsSignin: class CredentialsSignin extends Error {} }));
vi.mock("@/lib/db/users", () => ({ findUserByEmail: vi.fn() }));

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
