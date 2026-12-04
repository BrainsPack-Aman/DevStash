"use server";

import { revalidatePath } from "next/cache";

import { auth, signIn } from "@/auth";
import {
  changePassword as changeUserPassword,
  deleteAccount as deleteUserAccount,
  setPassword as setAccountPassword,
} from "@/lib/account";
import { requestDeletionCode, verifyDeletionCode } from "@/lib/account-deletion";
import { changePasswordSchema, deleteAccountCodeSchema, setPasswordSchema } from "@/lib/auth-schemas";
import { getFieldErrors } from "@/lib/form-errors";
import { signOutAndClearCookies } from "@/lib/sign-out";
import type { ChangePasswordState, DeleteAccountState } from "@/types/profile";

const SIGNED_OUT_MESSAGE = "Your session has expired. Sign in again.";
const FAILED_MESSAGE = "Something went wrong. Please try again.";

export async function changePassword(
  _previous: ChangePasswordState | null,
  formData: FormData,
): Promise<ChangePasswordState> {
  // The account always comes from the session, never from the form.
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return { success: false, error: SIGNED_OUT_MESSAGE };
  }

  const parsed = changePasswordSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    return { success: false, fieldErrors: getFieldErrors(parsed.error) };
  }

  let result;
  try {
    result = await changeUserPassword(userId, parsed.data.currentPassword, parsed.data.password);
  } catch (error) {
    console.error("Changing the password failed:", error);
    return { success: false, error: FAILED_MESSAGE };
  }

  switch (result) {
    case "success":
      // The change ended every session, this one included. Sign in again with the new password so
      // only the other devices are signed out. If that fails, the next page asks to sign in.
      if (session.user?.email) {
        try {
          await signIn("credentials", {
            email: session.user.email.toLowerCase(),
            password: parsed.data.password,
            redirect: false,
          });
        } catch (error) {
          console.error("Signing in again after the password change failed:", error);
        }
      }
      return { success: true };
    case "wrong-password":
      return { success: false, fieldErrors: { currentPassword: "Current password is incorrect." } };
    case "same-password":
      return { success: false, fieldErrors: { password: "Choose a password you haven't used before." } };
    case "no-password":
      return { success: false, error: "This account has no password. Use Forgot password to set one." };
  }
}

/** Gives a signed-in account without a password (GitHub only) its first one. */
export async function setPassword(
  _previous: ChangePasswordState | null,
  formData: FormData,
): Promise<ChangePasswordState> {
  const userId = (await auth())?.user?.id;
  if (!userId) {
    return { success: false, error: SIGNED_OUT_MESSAGE };
  }

  const parsed = setPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    return { success: false, fieldErrors: getFieldErrors(parsed.error) };
  }

  let result;
  try {
    result = await setAccountPassword(userId, parsed.data.password);
  } catch (error) {
    console.error("Setting the password failed:", error);
    return { success: false, error: FAILED_MESSAGE };
  }

  if (result === "has-password") {
    return { success: false, error: "This account already has a password. Use Change password." };
  }
  // The page shows Change password from now on.
  revalidatePath("/profile");
  return { success: true };
}

/** Emails the signed-in user the code that confirms deleting their account. */
export async function sendDeleteAccountCode(): Promise<DeleteAccountState> {
  const user = (await auth())?.user;
  if (!user?.id || !user.email) {
    return { success: false, error: SIGNED_OUT_MESSAGE };
  }

  const result = await requestDeletionCode(user.id, user.email);
  if (result === "cooldown") {
    return { success: false, error: "A code was just sent. Check your email, or wait a minute for a new one." };
  }
  return result === "sent" ? { success: true } : { success: false, error: FAILED_MESSAGE };
}

export async function deleteAccount(code: string): Promise<DeleteAccountState> {
  const userId = (await auth())?.user?.id;
  if (!userId) {
    return { success: false, error: SIGNED_OUT_MESSAGE };
  }

  const parsed = deleteAccountCodeSchema.safeParse({ code });
  if (!parsed.success) {
    return { success: false, error: "Enter the 6-digit code from your email." };
  }

  try {
    const check = await verifyDeletionCode(userId, parsed.data.code);
    if (check !== "valid") {
      return {
        success: false,
        error:
          check === "expired"
            ? "That code has expired. Request a new one."
            : "That code is not right. Request a new one.",
      };
    }
    await deleteUserAccount(userId);
  } catch (error) {
    console.error("Deleting the account failed:", error);
    return { success: false, error: FAILED_MESSAGE };
  }

  // Clears every auth cookie and redirects (by throwing, so it is not caught above).
  return signOutAndClearCookies();
}
