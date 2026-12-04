import { beforeEach, describe, expect, it, vi } from "vitest";

import { revalidatePath } from "next/cache";

import { changePassword, deleteAccount, sendDeleteAccountCode, setPassword } from "@/actions/profile";
import { auth, signIn } from "@/auth";
import {
  changePassword as changeUserPassword,
  deleteAccount as deleteUserAccount,
  setPassword as setUserPassword,
} from "@/lib/account";
import { requestDeletionCode, verifyDeletionCode } from "@/lib/account-deletion";
import { signOutAndClearCookies } from "@/lib/sign-out";

vi.mock("@/auth", () => ({ auth: vi.fn(), signIn: vi.fn() }));
vi.mock("@/lib/sign-out", () => ({ signOutAndClearCookies: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/account", () => ({ changePassword: vi.fn(), deleteAccount: vi.fn(), setPassword: vi.fn() }));
vi.mock("@/lib/account-deletion", () => ({ requestDeletionCode: vi.fn(), verifyDeletionCode: vi.fn() }));

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) {
    data.set(key, value);
  }
  return data;
}

const fields = { currentPassword: "old-password", password: "new-password", confirmPassword: "new-password" };

function signedIn() {
  vi.mocked(auth).mockResolvedValue({ user: { id: "u1", email: "a@example.com" } } as never);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("changePassword", () => {
  it("needs a session", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);

    const state = await changePassword(null, form(fields));

    expect(state.success).toBe(false);
    expect(changeUserPassword).not.toHaveBeenCalled();
  });

  it("returns field errors for invalid input", async () => {
    signedIn();

    const state = await changePassword(null, form({ ...fields, confirmPassword: "different" }));

    expect(state).toEqual({ success: false, fieldErrors: { confirmPassword: "Passwords do not match." } });
    expect(changeUserPassword).not.toHaveBeenCalled();
  });

  it("changes the password of the signed-in user", async () => {
    signedIn();
    vi.mocked(changeUserPassword).mockResolvedValue("success");

    expect(await changePassword(null, form(fields))).toEqual({ success: true });
    expect(changeUserPassword).toHaveBeenCalledWith("u1", "old-password", "new-password");
  });

  it("signs this device in again, because the change ended every session", async () => {
    signedIn();
    vi.mocked(changeUserPassword).mockResolvedValue("success");

    await changePassword(null, form(fields));

    expect(signIn).toHaveBeenCalledWith("credentials", {
      email: "a@example.com",
      password: "new-password",
      redirect: false,
    });
  });

  it("still reports success when signing in again fails", async () => {
    signedIn();
    vi.mocked(changeUserPassword).mockResolvedValue("success");
    vi.mocked(signIn).mockRejectedValue(new Error("down"));

    expect(await changePassword(null, form(fields))).toEqual({ success: true });
  });

  it("reports a wrong current password under its field", async () => {
    signedIn();
    vi.mocked(changeUserPassword).mockResolvedValue("wrong-password");

    expect(await changePassword(null, form(fields))).toEqual({
      success: false,
      fieldErrors: { currentPassword: "Current password is incorrect." },
    });
  });

  it("reports a reused password under the new password field", async () => {
    signedIn();
    vi.mocked(changeUserPassword).mockResolvedValue("same-password");

    const state = await changePassword(null, form(fields));

    expect(state.fieldErrors?.password).toBe("Choose a password you haven't used before.");
  });

  it("returns a general error when saving fails", async () => {
    signedIn();
    vi.mocked(changeUserPassword).mockRejectedValue(new Error("db down"));

    const state = await changePassword(null, form(fields));

    expect(state).toEqual({ success: false, error: "Something went wrong. Please try again." });
  });
});

describe("sendDeleteAccountCode", () => {
  it("needs a session", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);

    expect((await sendDeleteAccountCode()).success).toBe(false);
    expect(requestDeletionCode).not.toHaveBeenCalled();
  });

  it("sends the code to the signed-in user's own email", async () => {
    signedIn();
    vi.mocked(requestDeletionCode).mockResolvedValue("sent");

    expect(await sendDeleteAccountCode()).toEqual({ success: true });
    expect(requestDeletionCode).toHaveBeenCalledWith("u1", "a@example.com");
  });

  it("explains the cooldown and a failed send", async () => {
    signedIn();
    vi.mocked(requestDeletionCode).mockResolvedValueOnce("cooldown").mockResolvedValueOnce("failed");

    expect((await sendDeleteAccountCode()).error).toContain("just sent");
    expect((await sendDeleteAccountCode()).error).toBe("Something went wrong. Please try again.");
  });
});

describe("deleteAccount", () => {
  it("needs a session", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);

    expect((await deleteAccount("123456")).success).toBe(false);
    expect(deleteUserAccount).not.toHaveBeenCalled();
  });

  it("rejects a code that is not six digits without checking it", async () => {
    signedIn();

    expect((await deleteAccount("12345")).success).toBe(false);
    expect(verifyDeletionCode).not.toHaveBeenCalled();
    expect(deleteUserAccount).not.toHaveBeenCalled();
  });

  it("does not delete or sign out on a wrong or expired code", async () => {
    signedIn();
    vi.mocked(verifyDeletionCode).mockResolvedValueOnce("invalid").mockResolvedValueOnce("expired");

    expect((await deleteAccount("123456")).error).toContain("not right");
    expect((await deleteAccount("123456")).error).toContain("expired");
    expect(deleteUserAccount).not.toHaveBeenCalled();
    expect(signOutAndClearCookies).not.toHaveBeenCalled();
  });

  it("deletes the signed-in user after a valid code, then signs out", async () => {
    signedIn();
    vi.mocked(verifyDeletionCode).mockResolvedValue("valid");

    await deleteAccount("123456");

    expect(verifyDeletionCode).toHaveBeenCalledWith("u1", "123456");
    expect(deleteUserAccount).toHaveBeenCalledWith("u1");
    expect(signOutAndClearCookies).toHaveBeenCalled();
  });

  it("does not sign out when deleting fails", async () => {
    signedIn();
    vi.mocked(verifyDeletionCode).mockResolvedValue("valid");
    vi.mocked(deleteUserAccount).mockRejectedValue(new Error("db down"));

    const state = await deleteAccount("123456");

    expect(state.success).toBe(false);
    expect(signOutAndClearCookies).not.toHaveBeenCalled();
  });
});

describe("setPassword", () => {
  const newFields = { password: "new-password", confirmPassword: "new-password" };

  it("needs a session", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);

    const state = await setPassword(null, form(newFields));

    expect(state.success).toBe(false);
    expect(setUserPassword).not.toHaveBeenCalled();
  });

  it("returns field errors when the passwords differ", async () => {
    signedIn();

    const state = await setPassword(null, form({ ...newFields, confirmPassword: "different" }));

    expect(state).toEqual({ success: false, fieldErrors: { confirmPassword: "Passwords do not match." } });
    expect(setUserPassword).not.toHaveBeenCalled();
  });

  it("sets the password of the signed-in user and refreshes the profile", async () => {
    signedIn();
    vi.mocked(setUserPassword).mockResolvedValue("success");

    expect(await setPassword(null, form(newFields))).toEqual({ success: true });
    expect(setUserPassword).toHaveBeenCalledWith("u1", "new-password");
    expect(revalidatePath).toHaveBeenCalledWith("/profile");
  });

  it("refuses an account that already has a password", async () => {
    signedIn();
    vi.mocked(setUserPassword).mockResolvedValue("has-password");

    const state = await setPassword(null, form(newFields));

    expect(state.success).toBe(false);
    expect(state.error).toContain("already has a password");
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("reports a failure without leaking details", async () => {
    signedIn();
    vi.mocked(setUserPassword).mockRejectedValue(new Error("db down"));

    expect(await setPassword(null, form(newFields))).toEqual({
      success: false,
      error: "Something went wrong. Please try again.",
    });
  });
});
