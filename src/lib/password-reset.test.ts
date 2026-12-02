import { hash } from "bcryptjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { findUserByEmail, setUserPassword } from "@/lib/db/users";
import {
  deleteVerificationToken,
  findVerificationToken,
  replaceVerificationToken,
} from "@/lib/db/verification-tokens";
import { sendEmail } from "@/lib/email";
import {
  checkPasswordResetToken,
  completePasswordReset,
  requestPasswordReset,
  resetIdentifier,
} from "@/lib/password-reset";
import { hashToken } from "@/lib/verification-token";

vi.mock("@/lib/db/users", () => ({ findUserByEmail: vi.fn(), setUserPassword: vi.fn() }));
vi.mock("@/lib/db/verification-tokens", () => ({
  deleteVerificationToken: vi.fn(),
  findVerificationToken: vi.fn(),
  replaceVerificationToken: vi.fn(),
}));
vi.mock("@/lib/email", () => ({ sendEmail: vi.fn() }));

const address = "a@example.com";
const passwordUser = {
  id: "u1",
  name: "Test",
  email: address,
  image: null,
  hashedPassword: "hash",
  emailVerified: new Date(),
};
const githubUser = { ...passwordUser, hashedPassword: null, emailVerified: null };

const record = (identifier: string, expiresInMs = 60_000) => ({
  identifier,
  token: "hash",
  expires: new Date(Date.now() + expiresInMs),
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("APP_URL", "https://app.example.com");
  vi.mocked(replaceVerificationToken).mockResolvedValue(true);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("requestPasswordReset", () => {
  it("emails a link to the reset page whose token matches the stored hash", async () => {
    vi.mocked(findUserByEmail).mockResolvedValue(passwordUser);

    await requestPasswordReset(address);

    const [stored] = vi.mocked(replaceVerificationToken).mock.calls[0];
    const [email] = vi.mocked(sendEmail).mock.calls[0];
    const link = new URL(email.text.match(/https:\S+/)![0]);

    expect(email.to).toBe(address);
    expect(email.subject).toMatch(/reset/i);
    expect(link.origin + link.pathname).toBe("https://app.example.com/reset-password");
    expect(stored.identifier).toBe(resetIdentifier(address));
    expect(stored.token).toBe(hashToken(link.searchParams.get("token")!));
  });

  it("expires the token after one hour", async () => {
    vi.mocked(findUserByEmail).mockResolvedValue(passwordUser);

    await requestPasswordReset(address);

    const [stored] = vi.mocked(replaceVerificationToken).mock.calls[0];
    const hours = (stored.expires.getTime() - Date.now()) / 3_600_000;
    expect(hours).toBeGreaterThan(0.99);
    expect(hours).toBeLessThanOrEqual(1);
  });

  it("sends GitHub-only accounts the set-a-password variant", async () => {
    vi.mocked(findUserByEmail).mockResolvedValue(githubUser);

    await requestPasswordReset(address);

    const [email] = vi.mocked(sendEmail).mock.calls[0];
    expect(email.subject).toMatch(/set a password/i);
    expect(email.text).toMatch(/GitHub/);
  });

  it("does nothing for an unknown address", async () => {
    vi.mocked(findUserByEmail).mockResolvedValue(null);

    await requestPasswordReset(address);

    expect(replaceVerificationToken).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("sends nothing within the cooldown", async () => {
    vi.mocked(findUserByEmail).mockResolvedValue(passwordUser);
    vi.mocked(replaceVerificationToken).mockResolvedValue(false);

    await requestPasswordReset(address);

    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("drops the token when the email cannot be sent, and does not throw", async () => {
    vi.mocked(findUserByEmail).mockResolvedValue(passwordUser);
    vi.mocked(sendEmail).mockRejectedValue(new Error("rejected"));

    await expect(requestPasswordReset(address)).resolves.toBeUndefined();

    const [stored] = vi.mocked(replaceVerificationToken).mock.calls[0];
    expect(deleteVerificationToken).toHaveBeenCalledWith(stored.token);
  });

  it("does not throw when the lookup fails", async () => {
    vi.mocked(findUserByEmail).mockRejectedValue(new Error("db down"));

    await expect(requestPasswordReset(address)).resolves.toBeUndefined();
  });
});

describe("checkPasswordResetToken", () => {
  it("looks the token up by its hash", async () => {
    vi.mocked(findVerificationToken).mockResolvedValue(record(resetIdentifier(address)));

    expect(await checkPasswordResetToken("raw")).toBe("valid");
    expect(findVerificationToken).toHaveBeenCalledWith(hashToken("raw"));
  });

  it("rejects an unknown token", async () => {
    vi.mocked(findVerificationToken).mockResolvedValue(null);

    expect(await checkPasswordResetToken("raw")).toBe("invalid");
  });

  it("rejects an email verification token", async () => {
    vi.mocked(findVerificationToken).mockResolvedValue(record(address));

    expect(await checkPasswordResetToken("raw")).toBe("invalid");
  });

  it("reports an expired token", async () => {
    vi.mocked(findVerificationToken).mockResolvedValue(record(resetIdentifier(address), -1000));

    expect(await checkPasswordResetToken("raw")).toBe("expired");
  });
});

describe("completePasswordReset", () => {
  it("sets a hashed password for the account and uses the token up", async () => {
    vi.mocked(findVerificationToken).mockResolvedValue(record(resetIdentifier(address)));
    vi.mocked(findUserByEmail).mockResolvedValue(passwordUser);

    expect(await completePasswordReset("raw", "new-password")).toBe("success");

    const [userId, hashed] = vi.mocked(setUserPassword).mock.calls[0];
    expect(userId).toBe("u1");
    expect(hashed).toMatch(/^\$2[aby]\$12\$/);
    expect(hashed).not.toContain("new-password");
    expect(deleteVerificationToken).toHaveBeenCalledWith(hashToken("raw"));
  });

  it("refuses the current password and keeps the token", async () => {
    vi.mocked(findVerificationToken).mockResolvedValue(record(resetIdentifier(address)));
    vi.mocked(findUserByEmail).mockResolvedValue({
      ...passwordUser,
      hashedPassword: await hash("old-password", 4),
    });

    expect(await completePasswordReset("raw", "old-password")).toBe("same-password");
    expect(setUserPassword).not.toHaveBeenCalled();
    expect(deleteVerificationToken).not.toHaveBeenCalled();
  });

  it("gives a GitHub-only account its first password", async () => {
    vi.mocked(findVerificationToken).mockResolvedValue(record(resetIdentifier(address)));
    vi.mocked(findUserByEmail).mockResolvedValue(githubUser);

    expect(await completePasswordReset("raw", "new-password")).toBe("success");
    expect(setUserPassword).toHaveBeenCalledWith("u1", expect.any(String));
  });

  it("rejects an unknown token and an email verification token", async () => {
    vi.mocked(findVerificationToken).mockResolvedValueOnce(null);
    expect(await completePasswordReset("raw", "new-password")).toBe("invalid");

    vi.mocked(findVerificationToken).mockResolvedValueOnce(record(address));
    expect(await completePasswordReset("raw", "new-password")).toBe("invalid");

    expect(setUserPassword).not.toHaveBeenCalled();
  });

  it("rejects and deletes an expired token", async () => {
    vi.mocked(findVerificationToken).mockResolvedValue(record(resetIdentifier(address), -1000));

    expect(await completePasswordReset("raw", "new-password")).toBe("expired");
    expect(deleteVerificationToken).toHaveBeenCalledWith(hashToken("raw"));
    expect(setUserPassword).not.toHaveBeenCalled();
  });

  it("rejects the token when its account is gone", async () => {
    vi.mocked(findVerificationToken).mockResolvedValue(record(resetIdentifier(address)));
    vi.mocked(findUserByEmail).mockResolvedValue(null);

    expect(await completePasswordReset("raw", "new-password")).toBe("invalid");
    expect(setUserPassword).not.toHaveBeenCalled();
  });

  it("keeps the token when saving the password fails", async () => {
    vi.mocked(findVerificationToken).mockResolvedValue(record(resetIdentifier(address)));
    vi.mocked(findUserByEmail).mockResolvedValue(passwordUser);
    vi.mocked(setUserPassword).mockRejectedValue(new Error("db down"));

    await expect(completePasswordReset("raw", "new-password")).rejects.toThrow("db down");
    expect(deleteVerificationToken).not.toHaveBeenCalled();
  });
});
