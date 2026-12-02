import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { findUserByEmail, markEmailVerified } from "@/lib/db/users";
import {
  deleteVerificationToken,
  findVerificationToken,
  replaceVerificationToken,
} from "@/lib/db/verification-tokens";
import { sendEmail } from "@/lib/email";
import {
  isEmailVerified,
  requestVerificationEmail,
  sendVerificationEmail,
  verifyEmailToken,
} from "@/lib/email-verification";
import { hashToken } from "@/lib/verification-token";

vi.mock("@/lib/db/users", () => ({ findUserByEmail: vi.fn(), markEmailVerified: vi.fn() }));
vi.mock("@/lib/db/verification-tokens", () => ({
  deleteVerificationToken: vi.fn(),
  findVerificationToken: vi.fn(),
  replaceVerificationToken: vi.fn(),
}));
vi.mock("@/lib/email", () => ({ sendEmail: vi.fn() }));

const address = "a@example.com";
const user = {
  id: "u1",
  name: "Test",
  email: address,
  image: null,
  hashedPassword: "hash",
  emailVerified: null,
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("APP_URL", "https://app.example.com");
  vi.mocked(replaceVerificationToken).mockResolvedValue(true);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("sendVerificationEmail", () => {
  it("emails a link whose token matches the stored hash", async () => {
    await sendVerificationEmail(address);

    const [stored] = vi.mocked(replaceVerificationToken).mock.calls[0];
    const [email] = vi.mocked(sendEmail).mock.calls[0];
    const link = new URL(email.text.match(/https:\S+/)![0]);

    expect(email.to).toBe(address);
    expect(link.origin + link.pathname).toBe("https://app.example.com/api/auth/verify-email");
    expect(stored.identifier).toBe(address);
    expect(stored.token).toBe(hashToken(link.searchParams.get("token")!));
  });

  it("sends nothing within the cooldown", async () => {
    vi.mocked(replaceVerificationToken).mockResolvedValue(false);

    await sendVerificationEmail(address);

    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("removes the token when the email fails, so another try is allowed", async () => {
    vi.mocked(sendEmail).mockRejectedValue(new Error("rejected"));

    await expect(sendVerificationEmail(address)).rejects.toThrow("rejected");

    const [stored] = vi.mocked(replaceVerificationToken).mock.calls[0];
    expect(deleteVerificationToken).toHaveBeenCalledWith(stored.token);
  });
});

describe("requestVerificationEmail", () => {
  it("sends to an unverified password account, at its stored address", async () => {
    vi.mocked(findUserByEmail).mockResolvedValue({ ...user, email: "A@example.com" });

    await requestVerificationEmail(address);

    expect(sendEmail).toHaveBeenCalledWith(expect.objectContaining({ to: "A@example.com" }));
  });

  it.each([
    ["an unknown email", null],
    ["a verified account", { ...user, emailVerified: new Date() }],
    ["an account without a password", { ...user, hashedPassword: null }],
  ])("sends nothing for %s", async (_case, found) => {
    vi.mocked(findUserByEmail).mockResolvedValue(found);

    await requestVerificationEmail(address);

    expect(replaceVerificationToken).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("logs failures instead of throwing", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(findUserByEmail).mockRejectedValue(new Error("connection refused"));

    await expect(requestVerificationEmail(address)).resolves.toBeUndefined();
    expect(log).toHaveBeenCalled();
  });
});

describe("isEmailVerified", () => {
  it.each([
    ["a verified account", { ...user, emailVerified: new Date() }, true],
    ["an unverified account", user, false],
    ["an unknown email", null, false],
  ])("answers for %s", async (_case, found, verified) => {
    vi.mocked(findUserByEmail).mockResolvedValue(found);

    expect(await isEmailVerified(address)).toBe(verified);
  });
});

describe("verifyEmailToken", () => {
  const record = (expires: Date) => ({
    identifier: address,
    token: hashToken("raw"),
    expires,
  });
  const inAnHour = () => new Date(Date.now() + 3_600_000);

  it("looks the token up by hash, verifies the account and uses up the token", async () => {
    vi.mocked(findVerificationToken).mockResolvedValue(record(inAnHour()));

    expect(await verifyEmailToken("raw")).toBe("success");
    expect(findVerificationToken).toHaveBeenCalledWith(hashToken("raw"));
    expect(markEmailVerified).toHaveBeenCalledWith(address);
    expect(deleteVerificationToken).toHaveBeenCalledWith(hashToken("raw"));
  });

  it("rejects an unknown or used token", async () => {
    vi.mocked(findVerificationToken).mockResolvedValue(null);

    expect(await verifyEmailToken("raw")).toBe("invalid");
    expect(markEmailVerified).not.toHaveBeenCalled();
  });

  it("rejects and deletes an expired token", async () => {
    vi.mocked(findVerificationToken).mockResolvedValue(record(new Date(Date.now() - 1000)));

    expect(await verifyEmailToken("raw")).toBe("expired");
    expect(markEmailVerified).not.toHaveBeenCalled();
    expect(deleteVerificationToken).toHaveBeenCalledWith(hashToken("raw"));
  });

  it("keeps the token when the account cannot be updated", async () => {
    vi.mocked(findVerificationToken).mockResolvedValue(record(inAnHour()));
    vi.mocked(markEmailVerified).mockRejectedValue(new Error("connection refused"));

    await expect(verifyEmailToken("raw")).rejects.toThrow("connection refused");
    expect(deleteVerificationToken).not.toHaveBeenCalled();
  });
});
