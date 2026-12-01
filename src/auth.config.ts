import type { NextAuthConfig } from "next-auth";
import GitHub from "next-auth/providers/github";

// Shared by src/auth.ts and src/proxy.ts, so keep it edge-compatible: no
// adapter or database code here. GitHub reads AUTH_GITHUB_ID and
// AUTH_GITHUB_SECRET from the environment.
export default {
  providers: [GitHub],
} satisfies NextAuthConfig;
