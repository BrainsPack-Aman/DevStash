import NextAuth from "next-auth";

import authConfig from "@/auth.config";
import { SIGN_IN_PATH } from "@/lib/auth-routes";

// A separate instance without the database adapter: it only reads the session
// token from the cookie.
const { auth } = NextAuth(authConfig);

export const proxy = auth((request) => {
  if (!request.auth) {
    const signInUrl = new URL(SIGN_IN_PATH, request.nextUrl.origin);
    signInUrl.searchParams.set("callbackUrl", request.nextUrl.href);
    return Response.redirect(signInUrl);
  }
});

export const config = {
  // Covers /dashboard, /profile and /items and everything under them.
  matcher: ["/dashboard/:path*", "/profile/:path*", "/items/:path*"],
};
