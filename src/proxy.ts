import NextAuth from "next-auth";

import authConfig from "@/auth.config";
import { HOME_PATH, SIGN_IN_PATH, isGuestOnlyPath } from "@/lib/auth-routes";

// A separate instance without the database adapter: it only reads the session
// token from the cookie.
const { auth } = NextAuth(authConfig);

export const proxy = auth((request) => {
  // Signed-in users have no use for the sign-in and register pages; they get
  // the landing page, which links on to the dashboard.
  if (request.auth && isGuestOnlyPath(request.nextUrl.pathname)) {
    return Response.redirect(new URL(HOME_PATH, request.nextUrl.origin));
  }

  if (!request.auth && !isGuestOnlyPath(request.nextUrl.pathname)) {
    const signInUrl = new URL(SIGN_IN_PATH, request.nextUrl.origin);
    signInUrl.searchParams.set("callbackUrl", request.nextUrl.href);
    return Response.redirect(signInUrl);
  }
});

export const config = {
  // Covers /dashboard, /profile, /settings, /favorites and /items and everything under them, plus the
  // sign-in and register pages (signed-in users are sent away from those).
  matcher: ["/dashboard/:path*", "/profile/:path*", "/settings/:path*", "/upgrade/:path*", "/favorites/:path*", "/search/:path*", "/items/:path*", "/collections/:path*", "/sign-in", "/register"],
};
