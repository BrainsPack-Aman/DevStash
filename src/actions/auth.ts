"use server";

import { AuthError } from "next-auth";

import { signIn } from "@/auth";
import { clearSessionCookies } from "@/lib/auth-cookies";
import { signOutAndClearCookies } from "@/lib/sign-out";
import {
  EMAIL_NOT_VERIFIED_CODE,
  EMAIL_NOT_VERIFIED_MESSAGE,
  INVALID_CREDENTIALS_MESSAGE,
  SIGN_IN_FAILED_MESSAGE,
} from "@/lib/auth-errors";
import { DASHBOARD_PATH } from "@/lib/auth-routes";
import { signInSchema } from "@/lib/auth-schemas";
import { getFieldErrors } from "@/lib/form-errors";
import { checkActionRateLimit, rateLimitedState, resetActionRateLimit } from "@/lib/rate-limit";
import type { SignInState } from "@/types/auth";

// Where to go after signing in. The redirect callback in auth.ts rejects URLs on
// other sites, so the value from the form does not need checking here.
function getRedirectTo(formData: FormData): string {
  const callbackUrl = formData.get("callbackUrl");
  return typeof callbackUrl === "string" && callbackUrl ? callbackUrl : DASHBOARD_PATH;
}

export async function signInWithCredentials(
  _previous: SignInState | null,
  formData: FormData,
): Promise<SignInState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { success: false, fieldErrors: getFieldErrors(parsed.error) };
  }

  const limit = await checkActionRateLimit("login", parsed.data.email);
  if (!limit.success) {
    return rateLimitedState(limit.reset);
  }

  // Only failed attempts should add up, so a correct password clears the count.
  // Each attempt is counted before it is checked, which keeps the limit atomic.
  const clearCount = () => resetActionRateLimit("login", parsed.data.email);

  try {
    await signIn("credentials", { ...parsed.data, redirectTo: getRedirectTo(formData) });
    await clearCount();
    return { success: true };
  } catch (error) {
    // A successful sign-in redirects by throwing, which has to pass through.
    if (!(error instanceof AuthError)) {
      await clearCount();
      throw error;
    }
    if (error.type === "CredentialsSignin") {
      if ("code" in error && error.code === EMAIL_NOT_VERIFIED_CODE) {
        // The password was right, so this was not a failed guess.
        await clearCount();
        return { success: false, error: EMAIL_NOT_VERIFIED_MESSAGE, unverifiedEmail: parsed.data.email };
      }
      return { success: false, error: INVALID_CREDENTIALS_MESSAGE };
    }
    console.error("Sign-in failed:", error);
    return { success: false, error: SIGN_IN_FAILED_MESSAGE };
  }
}

export async function signInWithGitHub(formData: FormData) {
  // Drop any earlier session first. Otherwise a failed GitHub sign-in leaves the
  // browser signed in as the previous user, and a new GitHub account could be
  // linked to that user.
  await clearSessionCookies();
  await signIn("github", { redirectTo: getRedirectTo(formData) });
}

export async function signOutUser() {
  await signOutAndClearCookies();
}
