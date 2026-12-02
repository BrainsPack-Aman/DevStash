import { randomBytes } from "node:crypto";

import { compare, hash } from "bcryptjs";
import { CredentialsSignin } from "next-auth";

import { EMAIL_NOT_VERIFIED_CODE } from "@/lib/auth-errors";
import { signInSchema } from "@/lib/auth-schemas";
import { findUserByEmail } from "@/lib/db/users";
import { BCRYPT_ROUNDS } from "@/lib/password";

let dummyHash: Promise<string> | undefined;

/** A hash of a random string, made once per process, compared against when no account matches. */
function getDummyHash(): Promise<string> {
  dummyHash ??= hash(randomBytes(32).toString("hex"), BCRYPT_ROUNDS);
  return dummyHash;
}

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
  // Always run one bcrypt compare, so the time taken does not show whether the
  // email belongs to an account with a password.
  const matches = await compare(parsed.data.password, user?.hashedPassword ?? (await getDummyHash()));
  if (!user?.hashedPassword || !matches) {
    return null;
  }
  if (!user.emailVerified) {
    throw new EmailNotVerifiedError();
  }

  return { id: user.id, name: user.name, email: user.email, image: user.image };
}
