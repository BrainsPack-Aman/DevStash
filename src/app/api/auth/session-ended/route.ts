import { clearAuthCookies } from "@/lib/auth-cookies";
import { SIGN_IN_PATH } from "@/lib/auth-routes";

// Visited by a redirect from a page that found the session ended (see SESSION_ENDED_PATH).
// Always answers "go to sign-in", so it leaks nothing and is harmless to open by hand.
export async function GET() {
  await clearAuthCookies();
  // A relative address, so the redirect does not depend on the Host header.
  return new Response(null, { status: 303, headers: { Location: SIGN_IN_PATH } });
}
