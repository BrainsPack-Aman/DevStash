import { PrismaAdapter } from "@auth/prisma-adapter";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";

import authConfig, { credentialFields } from "@/auth.config";
import { redirectAfterSignIn } from "@/lib/auth-redirect";
import { verifyCredentials } from "@/lib/credentials";
import { prisma } from "@/lib/prisma";

// Swap the placeholder from auth.config.ts for the real password check.
const providers = authConfig.providers.map((provider) =>
  typeof provider !== "function" && provider.id === "credentials"
    ? Credentials({ credentials: credentialFields, authorize: verifyCredentials })
    : provider,
);

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers,
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },
  callbacks: {
    redirect: redirectAfterSignIn,
    // The token subject is the database user id.
    session({ session, token }) {
      if (token.sub) {
        session.user.id = token.sub;
      }
      return session;
    },
  },
});
