import { redirect } from "next/navigation";
import { after } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { resetPassword, sendPasswordResetLink } from "@/actions/password-reset";
import { completePasswordReset, requestPasswordReset } from "@/lib/password-reset";

vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/password-reset", () => ({
  completePasswordReset: vi.fn(),
  requestPasswordReset: vi.fn(),
}));

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) {
    data.set(key, value);
  }
  return data;
}

const valid = { token: "raw", password: "new-password", confirmPassword: "new-password" };

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("sendPasswordResetLink", () => {
  it("answers the same for every valid address and sends after the response", async () => {
    const result = await sendPasswordResetLink(null, form({ email: " A@Example.com " }));

    expect(result).toEqual({ success: true });
    expect(requestPasswordReset).not.toHaveBeenCalled();

    const [callback] = vi.mocked(after).mock.calls[0];
    await (callback as () => Promise<void>)();
    expect(requestPasswordReset).toHaveBeenCalledWith("a@example.com");
  });

  it("returns a field error for an invalid address and sends nothing", async () => {
    const result = await sendPasswordResetLink(null, form({ email: "nope" }));

    expect(result.success).toBe(false);
    expect(result.fieldErrors?.email).toBeTruthy();
    expect(after).not.toHaveBeenCalled();
  });
});

describe("resetPassword", () => {
  it("redirects to sign-in after a successful reset", async () => {
    vi.mocked(completePasswordReset).mockResolvedValue("success");

    await resetPassword(null, form(valid));

    expect(completePasswordReset).toHaveBeenCalledWith("raw", "new-password");
    expect(redirect).toHaveBeenCalledWith("/sign-in?reset=1");
  });

  it("rejects mismatched passwords", async () => {
    const result = await resetPassword(null, form({ ...valid, confirmPassword: "other-pass" }));

    expect(result.fieldErrors?.confirmPassword).toBe("Passwords do not match.");
    expect(completePasswordReset).not.toHaveBeenCalled();
  });

  it("rejects a short password", async () => {
    const result = await resetPassword(null, form({ ...valid, password: "short", confirmPassword: "short" }));

    expect(result.fieldErrors?.password).toMatch(/at least 8/);
    expect(completePasswordReset).not.toHaveBeenCalled();
  });

  it("rejects a password over 72 bytes", async () => {
    const long = "a".repeat(73);
    const result = await resetPassword(null, form({ ...valid, password: long, confirmPassword: long }));

    expect(result.fieldErrors?.password).toMatch(/72 bytes/);
  });

  it("reports a missing token", async () => {
    const result = await resetPassword(null, form({ password: "new-password", confirmPassword: "new-password" }));

    expect(result.success).toBe(false);
    expect(result.error).toBeTruthy();
    expect(completePasswordReset).not.toHaveBeenCalled();
  });

  it.each([
    ["expired", /expired/],
    ["invalid", /not valid/],
  ] as const)("reports a %s link", async (outcome, message) => {
    vi.mocked(completePasswordReset).mockResolvedValue(outcome);

    const result = await resetPassword(null, form(valid));

    expect(result).toMatchObject({ success: false, error: expect.stringMatching(message) });
    expect(redirect).not.toHaveBeenCalled();
  });

  it("shows a password error when the new password is the current one", async () => {
    vi.mocked(completePasswordReset).mockResolvedValue("same-password");

    const result = await resetPassword(null, form(valid));

    expect(result.success).toBe(false);
    expect(result.passwordNote).toBe("Choose a password you haven't used before.");
    expect(redirect).not.toHaveBeenCalled();
  });

  it("reports a failure without throwing", async () => {
    vi.mocked(completePasswordReset).mockRejectedValue(new Error("db down"));

    const result = await resetPassword(null, form(valid));

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/went wrong/);
  });
});
