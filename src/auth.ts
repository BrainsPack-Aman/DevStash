import { PrismaAdapter } from "@auth/prisma-adapter";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";

import authConfig, { credentialFields } from "@/auth.config";
import { redirectAfterSignIn } from "@/lib/auth-redirect";
import { SIGN_IN_PATH } from "@/lib/auth-routes";
import { verifyCredentials } from "@/lib/credentials";
import { setUserImageIfMissing } from "@/lib/db/users";
import { canSignInWithGitHub } from "@/lib/github-link";
import { prisma } from "@/lib/prisma";
import { checkSessionToken } from "@/lib/session-version";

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
  events: {
    // A GitHub account linked to an existing user gives that user the GitHub
    // picture, if they have none. Name and email stay the account's own.
    async linkAccount({ user, account, profile }) {
      const image = account.provider === "github" ? (profile as { avatar_url?: string }).avatar_url : null;
      if (user.id && image) {
        await setUserImageIfMissing(user.id, image);
      }
    },
  },
  callbacks: {
    // GitHub sign-ins are refused for a password account that never verified its email.
    async signIn({ account, user }) {
      if (account?.provider !== "github") {
        return true;
      }
      return (await canSignInWithGitHub(user.email)) || `${SIGN_IN_PATH}?error=OAuthAccountNotLinked`;
    },
    redirect: redirectAfterSignIn,
    // Sessions are JWTs, which nothing could end early. Each carries the user's session version, and
    // one for a deleted user or an outdated version is dropped, so a changed or reset password
    // signs out the other devices.
    jwt({ token, user }) {
      return checkSessionToken(token, user?.id, Boolean(user));
    },
    // The token subject is the database user id.
    session({ session, token }) {
      if (token.sub) {
        session.user.id = token.sub;
      }
      return session;
    },
  },
});
