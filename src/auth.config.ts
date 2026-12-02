import type { NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import GitHub from "next-auth/providers/github";

import { SIGN_IN_PATH } from "@/lib/auth-routes";

// The fields the Credentials provider accepts.
export const credentialFields = {
  email: { label: "Email", type: "email" },
  password: { label: "Password", type: "password" },
};

// Shared by src/auth.ts and src/proxy.ts, so keep it edge-compatible: no
// adapter, database or bcrypt code here. GitHub reads AUTH_GITHUB_ID and
// AUTH_GITHUB_SECRET from the environment. The Credentials provider rejects
// everyone here; src/auth.ts replaces it with the real password check.
export default {
  providers: [
    // A GitHub sign-in whose email matches an existing account is linked to it;
    // src/auth.ts refuses that for password accounts that never verified.
    GitHub({ allowDangerousEmailAccountLinking: true }),
    Credentials({ credentials: credentialFields, authorize: () => null }),
  ],
  // Our own pages instead of the Auth.js ones. Errors show on the sign-in page.
  pages: { signIn: SIGN_IN_PATH, error: SIGN_IN_PATH },
} satisfies NextAuthConfig;
