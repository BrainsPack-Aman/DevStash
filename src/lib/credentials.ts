import { compare } from "bcryptjs";
import { CredentialsSignin } from "next-auth";

import { EMAIL_NOT_VERIFIED_CODE } from "@/lib/auth-errors";
import { signInSchema } from "@/lib/auth-schemas";
import { findUserByEmail } from "@/lib/db/users";

export class EmailNotVerifiedError extends CredentialsSignin {
  code = EMAIL_NOT_VERIFIED_CODE;
}

/**
 * The Credentials provider's check: returns the user when the email and password
 * match, otherwise null. Accounts without a password (GitHub only) never match.
 * Throws EmailNotVerifiedError for a match whose email is not verified, so only
 * someone who knows the password learns that.
 */
export async function verifyCredentials(credentials: unknown) {
  const parsed = signInSchema.safeParse(credentials);
  if (!parsed.success) {
    return null;
  }

  const user = await findUserByEmail(parsed.data.email);
  if (!user?.hashedPassword || !(await compare(parsed.data.password, user.hashedPassword))) {
    return null;
  }
  if (!user.emailVerified) {
    throw new EmailNotVerifiedError();
  }

  return { id: user.id, name: user.name, email: user.email, image: user.image };
}
