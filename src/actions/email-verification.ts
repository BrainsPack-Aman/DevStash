"use server";

import { after } from "next/server";

import { resendVerificationSchema } from "@/lib/auth-schemas";
import { isEmailVerified, requestVerificationEmail } from "@/lib/email-verification";
import { getFieldErrors } from "@/lib/form-errors";
import { getPendingEmail } from "@/lib/pending-verification";
import { checkActionRateLimit, rateLimitedState } from "@/lib/rate-limit";
import type { ResendState } from "@/types/auth";

/** Whether the address that registered in this browser is verified yet. */
export async function checkPendingVerification(): Promise<boolean> {
  try {
    const email = await getPendingEmail();
    return email ? await isEmailVerified(email) : false;
  } catch (error) {
    console.error("Checking the email verification failed:", error);
    return false;
  }
}

export async function resendVerificationEmail(
  _previous: ResendState | null,
  formData: FormData,
): Promise<ResendState> {
  const parsed = resendVerificationSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) {
    return { success: false, fieldErrors: getFieldErrors(parsed.error) };
  }

  const limit = await checkActionRateLimit("resendVerification", parsed.data.email);
  if (!limit.success) {
    return rateLimitedState(limit.reset);
  }

  // Sent after the response, so its timing does not show whether the account
  // exists. Every valid address gets the same answer.
  after(() => requestVerificationEmail(parsed.data.email));
  return { success: true };
}
