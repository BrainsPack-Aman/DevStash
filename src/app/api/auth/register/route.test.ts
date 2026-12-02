import { compare, hash } from "bcryptjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sendAccountExistsEmail } from "@/lib/account-exists-email";
import { createPasswordUser, findUserByEmail } from "@/lib/db/users";
import { sendVerificationEmail } from "@/lib/email-verification";
import { setPendingEmail } from "@/lib/pending-verification";

import { POST } from "./route";

vi.mock("@/lib/db/users", () => ({
  findUserByEmail: vi.fn(),
  createPasswordUser: vi.fn(),
}));
vi.mock("@/lib/email-verification", () => ({ sendVerificationEmail: vi.fn() }));
vi.mock("@/lib/pending-verification", () => ({ setPendingEmail: vi.fn() }));
vi.mock("@/lib/account-exists-email", () => ({ sendAccountExistsEmail: vi.fn() }));

const valid = {
  name: "Test",
  email: "test@test.com",
  password: "password123",
  confirmPassword: "password123",
};

function register(body: unknown) {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  return POST(new Request("http://localhost/api/auth/register", { method: "POST", body: text }));
}

describe("POST /api/auth/register", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(findUserByEmail).mockResolvedValue(null);
    vi.mocked(createPasswordUser).mockImplementation(async ({ name, email }) => ({ id: "u1", name, email }));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("creates the user with a hashed password and does not return the hash", async () => {
    const response = await register({ ...valid, email: "  Test@Test.com " });

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      success: true,
      data: { id: "u1", name: "Test", email: "test@test.com", verificationEmailSent: true },
    });

    const [created] = vi.mocked(createPasswordUser).mock.calls[0];
    expect(created.hashedPassword).toMatch(/^\$2[aby]\$12\$/);
    expect(await compare(valid.password, created.hashedPassword)).toBe(true);
    expect(sendVerificationEmail).toHaveBeenCalledWith("test@test.com");
    expect(setPendingEmail).toHaveBeenCalledWith("test@test.com");
  });

  it("still creates the account when the verification email fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(sendVerificationEmail).mockRejectedValue(new Error("rejected"));

    const response = await register(valid);

    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({
      success: true,
      data: { verificationEmailSent: false },
    });
  });

  it.each([
    ["a body that is not JSON", "not json", "Send a JSON object with name, email, password and confirmPassword."],
    ["a missing name", { ...valid, name: undefined }, "Name is required."],
    ["a blank name", { ...valid, name: "   " }, "Name is required."],
    ["an invalid email", { ...valid, email: "test" }, "Enter a valid email address."],
    ["a short password", { ...valid, password: "short", confirmPassword: "short" }, "Password must be at least 8 characters."],
    [
      "a password bcrypt would cut off",
      { ...valid, password: "a".repeat(73), confirmPassword: "a".repeat(73) },
      "Password must be 72 bytes or fewer.",
    ],
    ["passwords that differ", { ...valid, confirmPassword: "password124" }, "Passwords do not match."],
  ])("rejects %s", async (_case, body, error) => {
    const response = await register(body);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ success: false, error });
    expect(createPasswordUser).not.toHaveBeenCalled();
  });

  it("answers an already registered email like a new one, and sends a notice instead", async () => {
    vi.mocked(findUserByEmail).mockResolvedValue({
      id: "u0",
      name: "Existing",
      email: valid.email,
      image: null,
      hashedPassword: null,
      emailVerified: null,
    });

    const response = await register(valid);

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      success: true,
      data: { id: "", name: "Test", email: valid.email, verificationEmailSent: true },
    });
    expect(sendAccountExistsEmail).toHaveBeenCalledWith(valid.email);
    expect(createPasswordUser).not.toHaveBeenCalled();
    expect(sendVerificationEmail).not.toHaveBeenCalled();
    expect(setPendingEmail).not.toHaveBeenCalled();
  });

  describe("for an account that is not verified yet", () => {
    const unverified = async () => ({
      id: "u0",
      name: "First name",
      email: valid.email,
      image: null,
      hashedPassword: await hash(valid.password, 4),
      emailVerified: null,
    });

    it("sends a new link for the same password, changing nothing", async () => {
      vi.mocked(findUserByEmail).mockResolvedValue(await unverified());

      const response = await register(valid);

      expect(response.status).toBe(201);
      expect(await response.json()).toEqual({
        success: true,
        data: { id: "u0", name: "Test", email: valid.email, verificationEmailSent: true },
      });
      expect(sendVerificationEmail).toHaveBeenCalledWith(valid.email);
      expect(setPendingEmail).toHaveBeenCalledWith(valid.email);
      expect(createPasswordUser).not.toHaveBeenCalled();
    });

    it("answers a different password the same way, sending only the notice", async () => {
      vi.mocked(findUserByEmail).mockResolvedValue(await unverified());
      const other = "another-password";

      const response = await register({ ...valid, password: other, confirmPassword: other });

      expect(response.status).toBe(201);
      expect(sendAccountExistsEmail).toHaveBeenCalledWith(valid.email);
      expect(sendVerificationEmail).not.toHaveBeenCalled();
      expect(setPendingEmail).not.toHaveBeenCalled();
    });

    it("sends only the notice once the account is verified", async () => {
      vi.mocked(findUserByEmail).mockResolvedValue({
        ...(await unverified()),
        emailVerified: new Date(),
      });

      expect((await register(valid)).status).toBe(201);
      expect(sendAccountExistsEmail).toHaveBeenCalledWith(valid.email);
      expect(sendVerificationEmail).not.toHaveBeenCalled();
    });
  });

  it("treats an email taken between the check and the insert as already registered", async () => {
    vi.mocked(createPasswordUser).mockResolvedValue(null);
    vi.mocked(findUserByEmail).mockResolvedValueOnce(null).mockResolvedValueOnce({
      id: "u0",
      name: "Existing",
      email: valid.email,
      image: null,
      hashedPassword: null,
      emailVerified: new Date(),
    });

    const response = await register(valid);

    expect(response.status).toBe(201);
    expect(sendAccountExistsEmail).toHaveBeenCalledWith(valid.email);
  });

  it("hides database errors", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(findUserByEmail).mockRejectedValue(new Error("connection refused"));

    const response = await register(valid);

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      success: false,
      error: "Could not create the account. Please try again.",
    });
  });
});
