import type { NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import GitHub from "next-auth/providers/github";

// The fields on the default sign-in page.
export const credentialFields = {
  email: { label: "Email", type: "email" },
  password: { label: "Password", type: "password" },
};

// Shared by src/auth.ts and src/proxy.ts, so keep it edge-compatible: no
// adapter, database or bcrypt code here. GitHub reads AUTH_GITHUB_ID and
// AUTH_GITHUB_SECRET from the environment. The Credentials provider rejects
// everyone here; src/auth.ts replaces it with the real password check.
export default {
  providers: [GitHub, Credentials({ credentials: credentialFields, authorize: () => null })],
} satisfies NextAuthConfig;
