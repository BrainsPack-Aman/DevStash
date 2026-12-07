// The landing page, open to everyone.
export const HOME_PATH = "/";
export const SIGN_IN_PATH = "/sign-in";
// Where a page sends a visitor whose session was ended (password changed or reset, account
// deleted): it expires the stale cookie, then goes to sign-in. Without that, the proxy, which only
// reads the cookie, would still see them as signed in and keep them away from the sign-in page.
export const SESSION_ENDED_PATH = "/api/auth/session-ended";
export const REGISTER_PATH = "/register";
export const PROFILE_PATH = "/profile";
export const SETTINGS_PATH = "/settings";
export const UPGRADE_PATH = "/upgrade";
export const FAVORITES_PATH = "/favorites";
export const SEARCH_PATH = "/search";
export const DASHBOARD_PATH = "/dashboard";
// The page about verifying an email, and the address the emailed link opens.
export const VERIFY_EMAIL_PATH = "/verify-email";
export const VERIFY_EMAIL_API_PATH = "/api/auth/verify-email";
// Forgot password: ask for a link, then set the new password through it.
export const FORGOT_PASSWORD_PATH = "/forgot-password";
export const RESET_PASSWORD_PATH = "/reset-password";

// Pages for people who are signed out: a signed-in user is sent to the
// landing page instead (so back from the dashboard shows it). Forgot and reset password stay open, since a GitHub-only
// account can use them while signed in to add a password.
const GUEST_ONLY_PATHS = [SIGN_IN_PATH, REGISTER_PATH];

export function isGuestOnlyPath(pathname: string): boolean {
  return GUEST_ONLY_PATHS.some((path) => pathname === path || pathname === `${path}/`);
}
