export const INVALID_CREDENTIALS_MESSAGE = "Invalid email or password.";
export const SIGN_IN_FAILED_MESSAGE = "Could not sign in. Please try again.";
export const EMAIL_NOT_VERIFIED_MESSAGE = "Verify your email before signing in.";
// The `code` on the Auth.js error for a correct password on an unverified account.
export const EMAIL_NOT_VERIFIED_CODE = "email_not_verified";

// The `code` on the Auth.js error when too many sign-in attempts were made.
export const RATE_LIMITED_CODE = "rate_limited";

const MESSAGES: Record<string, string> = {
  CredentialsSignin: INVALID_CREDENTIALS_MESSAGE,
  // GitHub returned an email that already belongs to a password account.
  OAuthAccountNotLinked:
    "An account with this email already exists. Sign in with your email and password.",
  AccessDenied: "Access was denied.",
};

/** The message for an Auth.js error code, or null when there is no error. */
export function getSignInErrorMessage(code: string | undefined): string | null {
  if (!code) {
    return null;
  }
  return Object.hasOwn(MESSAGES, code) ? MESSAGES[code] : SIGN_IN_FAILED_MESSAGE;
}
