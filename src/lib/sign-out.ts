import { redirect } from "next/navigation";

import { signOut } from "@/auth";
import { clearAuthCookies } from "@/lib/auth-cookies";
import { SIGN_IN_PATH } from "@/lib/auth-routes";

/**
 * Signs out, expires every auth cookie (Auth.js only clears the session one) and
 * goes to the sign-in page. Redirects by throwing, so nothing after it runs.
 */
export async function signOutAndClearCookies(): Promise<never> {
  await signOut({ redirect: false });
  await clearAuthCookies();
  redirect(SIGN_IN_PATH);
}
