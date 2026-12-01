import { compare } from "bcryptjs";

import { signInSchema } from "@/lib/auth-schemas";
import { findUserByEmail } from "@/lib/db/users";

/**
 * The Credentials provider's check: returns the user when the email and password
 * match, otherwise null. Accounts without a password (GitHub only) never match.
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

  return { id: user.id, name: user.name, email: user.email, image: user.image };
}
