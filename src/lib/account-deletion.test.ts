import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  deletionIdentifier,
  generateDeletionCode,
  requestDeletionCode,
  verifyDeletionCode,
} from "@/lib/account-deletion";
import {
  deleteVerificationToken,
  deleteVerificationTokensByIdentifier,
  findVerificationToken,
  replaceVerificationToken,
} from "@/lib/db/verification-tokens";
import { sendEmail } from "@/lib/email";
import { hashToken } from "@/lib/verification-token";

vi.mock("@/lib/db/verification-tokens", () => ({
  deleteVerificationToken: vi.fn(),
  deleteVerificationTokensByIdentifier: vi.fn(),
  findVerificationToken: vi.fn(),
  replaceVerificationToken: vi.fn(),
}));
vi.mock("@/lib/email", () => ({ sendEmail: vi.fn() }));

const record = (userId: string, expiresInMs = 60_000) => ({
  identifier: deletionIdentifier(userId),
  token: "hash",
  expires: new Date(Date.now() + expiresInMs),
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("generateDeletionCode", () => {
  it("is always six digits", () => {
    for (let i = 0; i < 200; i++) {
      expect(generateDeletionCode()).toMatch(/^\d{6}$/);
    }
  });
});

describe("requestDeletionCode", () => {
  it("stores a salted hash, never the code, and emails the code", async () => {
    vi.mocked(replaceVerificationToken).mockResolvedValue(true);

    expect(await requestDeletionCode("u1", "a@example.com")).toBe("sent");

    const [stored] = vi.mocked(replaceVerificationToken).mock.calls[0];
    const email = vi.mocked(sendEmail).mock.calls[0][0];
    const code = email.text.match(/\b\d{6}\b/)?.[0] ?? "";
    expect(email.to).toBe("a@example.com");
    expect(stored.identifier).toBe("account-delete:u1");
    expect(stored.token).toBe(hashToken(`u1:${code}`));
    expect(stored.token).not.toContain(code);
    // Ten minutes, give or take the test's own runtime.
    expect(stored.expires.getTime() - Date.now()).toBeGreaterThan(9 * 60_000);
    expect(stored.expires.getTime() - Date.now()).toBeLessThanOrEqual(10 * 60_000);
  });

  it("sends nothing within the cooldown", async () => {
    vi.mocked(replaceVerificationToken).mockResolvedValue(false);

    expect(await requestDeletionCode("u1", "a@example.com")).toBe("cooldown");
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("removes the stored code when the email cannot be sent", async () => {
    vi.mocked(replaceVerificationToken).mockResolvedValue(true);
    vi.mocked(sendEmail).mockRejectedValue(new Error("resend down"));

    expect(await requestDeletionCode("u1", "a@example.com")).toBe("failed");
    expect(deleteVerificationToken).toHaveBeenCalledTimes(1);
  });
});

describe("verifyDeletionCode", () => {
  it("accepts the right code once and uses it up", async () => {
    vi.mocked(findVerificationToken).mockResolvedValue(record("u1"));
    vi.mocked(deleteVerificationToken).mockResolvedValue(true);

    expect(await verifyDeletionCode("u1", "123456")).toBe("valid");
    expect(findVerificationToken).toHaveBeenCalledWith(hashToken("u1:123456"));
    expect(deleteVerificationToken).toHaveBeenCalledWith(hashToken("u1:123456"));
  });

  it("refuses a code another request already used", async () => {
    vi.mocked(findVerificationToken).mockResolvedValue(record("u1"));
    vi.mocked(deleteVerificationToken).mockResolvedValue(false);

    expect(await verifyDeletionCode("u1", "123456")).toBe("invalid");
  });

  it("refuses an unknown code and uses up the stored one", async () => {
    vi.mocked(findVerificationToken).mockResolvedValue(null);

    expect(await verifyDeletionCode("u1", "000000")).toBe("invalid");
    expect(deleteVerificationTokensByIdentifier).toHaveBeenCalledWith("account-delete:u1");
  });

  it("refuses a code made for another user", async () => {
    vi.mocked(findVerificationToken).mockResolvedValue(record("someone-else"));

    expect(await verifyDeletionCode("u1", "123456")).toBe("invalid");
    expect(deleteVerificationToken).not.toHaveBeenCalled();
  });

  it("refuses an expired code", async () => {
    vi.mocked(findVerificationToken).mockResolvedValue(record("u1", -1));

    expect(await verifyDeletionCode("u1", "123456")).toBe("expired");
    expect(deleteVerificationToken).toHaveBeenCalledTimes(1);
  });
});
