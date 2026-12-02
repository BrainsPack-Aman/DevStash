import { findUserByEmail } from "@/lib/db/users";

/**
 * Whether a GitHub sign-in with this email may go ahead. GitHub accounts are
 * linked to an existing user with the same email, so that one person has one
 * account. The exception is a password account that never verified its email:
 * anyone could have registered it with a stranger's address and their own
 * password, and linking would hand GitHub's owner over to them.
 */
export async function canSignInWithGitHub(email: string | null | undefined): Promise<boolean> {
  if (!email) {
    return true;
  }

  const existing = await findUserByEmail(email.trim().toLowerCase());
  const unverifiedPasswordAccount = Boolean(existing?.hashedPassword) && !existing?.emailVerified;
  return !unverifiedPasswordAccount;
}
