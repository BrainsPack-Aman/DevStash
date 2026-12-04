import { randomBytes } from "node:crypto";

import { compare, hash } from "bcryptjs";
import { CredentialsSignin } from "next-auth";

import { EMAIL_NOT_VERIFIED_CODE, RATE_LIMITED_CODE } from "@/lib/auth-errors";
import { signInSchema } from "@/lib/auth-schemas";
import { findUserByEmail } from "@/lib/db/users";
import { BCRYPT_ROUNDS } from "@/lib/password";
import { checkRateLimit, getClientIp, resetActionRateLimit } from "@/lib/rate-limit";

let dummyHash: Promise<string> | undefined;

/** A hash of a random string, made once per process, compared against when no account matches. */
function getDummyHash(): Promise<string> {
  dummyHash ??= hash(randomBytes(32).toString("hex"), BCRYPT_ROUNDS);
  return dummyHash;
}

export class EmailNotVerifiedError extends CredentialsSignin {
  code = EMAIL_NOT_VERIFIED_CODE;
}

export class RateLimitedError extends CredentialsSignin {
  code = RATE_LIMITED_CODE;
}

/**
 * The Credentials provider's check: returns the user when the email and password
 * match, otherwise null. Accounts without a password (GitHub only) never match.
 * Throws EmailNotVerifiedError for a match whose email is not verified, so only
 * someone who knows the password learns that.
 *
 * The sign-in attempt limit lives here, not in the sign-in form's server action,
 * because POST /api/auth/callback/credentials reaches this function directly.
 * Each attempt is counted before it is checked; a correct password clears the count.
 * Throws RateLimitedError once the limit is reached.
 */
export async function verifyCredentials(credentials: unknown, request?: Request) {
  const parsed = signInSchema.safeParse(credentials);
  if (!parsed.success) {
    return null;
  }

  const ip = getClientIp(request?.headers ?? new Headers());
  const limit = await checkRateLimit("login", ip, parsed.data.email);
  if (!limit.success) {
    throw new RateLimitedError();
  }

  const user = await findUserByEmail(parsed.data.email);
  // Always run one bcrypt compare, so the time taken does not show whether the
  // email belongs to an account with a password.
  const matches = await compare(parsed.data.password, user?.hashedPassword ?? (await getDummyHash()));
  if (!user?.hashedPassword || !matches) {
    return null;
  }
  // The password was right, so this was not a failed guess.
  await resetActionRateLimit("login", parsed.data.email);
  if (!user.emailVerified) {
    throw new EmailNotVerifiedError();
  }

  return { id: user.id, name: user.name, email: user.email, image: user.image };
}
