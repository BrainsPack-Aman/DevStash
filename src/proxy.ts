import NextAuth from "next-auth";

import authConfig from "@/auth.config";

// A separate instance without the database adapter: it only reads the session
// token from the cookie.
const { auth } = NextAuth(authConfig);

export const proxy = auth((request) => {
  if (!request.auth) {
    const signInUrl = new URL("/api/auth/signin", request.nextUrl.origin);
    signInUrl.searchParams.set("callbackUrl", request.nextUrl.href);
    return Response.redirect(signInUrl);
  }
});

export const config = {
  // Covers /dashboard and everything under it.
  matcher: ["/dashboard/:path*"],
};
