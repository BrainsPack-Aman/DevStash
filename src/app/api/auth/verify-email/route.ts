import type { NextRequest } from "next/server";

import { SIGN_IN_PATH, VERIFY_EMAIL_PATH } from "@/lib/auth-routes";
import { verifyEmailToken, type VerificationResult } from "@/lib/email-verification";

// A relative address, so the redirect does not depend on the Host header.
function redirectTo(location: string) {
  return new Response(null, { status: 303, headers: { Location: location } });
}

// This tab is where the person carries on, so success goes straight to sign-in.
// The tab they registered in notices by itself and says it can be closed.
function redirectToResult(result: VerificationResult | "error") {
  return redirectTo(
    result === "success"
      ? `${SIGN_IN_PATH}?verified=1`
      : `${VERIFY_EMAIL_PATH}?status=${result}`,
  );
}

// The link in the verification email. It redirects, so the token does not stay in
// the address bar.
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token");
  if (!token) {
    return redirectToResult("invalid");
  }

  try {
    return redirectToResult(await verifyEmailToken(token));
  } catch (error) {
    console.error("Email verification failed:", error);
    return redirectToResult("error");
  }
}
