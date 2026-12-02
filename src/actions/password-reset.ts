"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";

import { forgotPasswordSchema, resetPasswordSchema } from "@/lib/auth-schemas";
import { SIGN_IN_PATH } from "@/lib/auth-routes";
import { getFieldErrors } from "@/lib/form-errors";
import { completePasswordReset, requestPasswordReset } from "@/lib/password-reset";
import { checkActionRateLimit, rateLimitedState } from "@/lib/rate-limit";
import type { ResendState, ResetPasswordState } from "@/types/auth";

export async function sendPasswordResetLink(
  _previous: ResendState | null,
  formData: FormData,
): Promise<ResendState> {
  const parsed = forgotPasswordSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) {
    return { success: false, fieldErrors: getFieldErrors(parsed.error) };
  }

  const limit = await checkActionRateLimit("forgotPassword");
  if (!limit.success) {
    return rateLimitedState(limit.reset);
  }

  // Sent after the response, so its timing does not show whether the account
  // exists. Every valid address gets the same answer.
  after(() => requestPasswordReset(parsed.data.email));
  return { success: true };
}

export async function resetPassword(
  _previous: ResetPasswordState | null,
  formData: FormData,
): Promise<ResetPasswordState> {
  const parsed = resetPasswordSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    const fieldErrors = getFieldErrors(parsed.error);
    const { token, ...rest } = fieldErrors;
    return { success: false, error: token, fieldErrors: rest };
  }

  const limit = await checkActionRateLimit("resetPassword");
  if (!limit.success) {
    return rateLimitedState(limit.reset);
  }

  let result;
  try {
    result = await completePasswordReset(parsed.data.token, parsed.data.password);
  } catch (error) {
    console.error("Resetting the password failed:", error);
    return { success: false, error: "Something went wrong. Please try again." };
  }
  if (result === "same-password") {
    return {
      success: false,
      passwordNote: "Choose a password you haven't used before.",
    };
  }
  if (result !== "success") {
    return {
      success: false,
      error:
        result === "expired"
          ? "This reset link has expired. Request a new one."
          : "This reset link is not valid. Request a new one.",
    };
  }

  redirect(`${SIGN_IN_PATH}?reset=1`);
}
