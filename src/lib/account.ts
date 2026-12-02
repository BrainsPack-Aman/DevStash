import { compare, hash } from "bcryptjs";

import { findUserPasswordHash, deleteUserById, setUserPassword } from "@/lib/db/users";
import { BCRYPT_ROUNDS } from "@/lib/password";

export type ChangePasswordResult = "success" | "no-password" | "wrong-password" | "same-password";

/**
 * Changes the password of a signed-in user who knows the current one. Accounts
 * without a password (GitHub only) cannot use this; they set one through the
 * forgot-password email instead.
 */
export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<ChangePasswordResult> {
  const hashedPassword = await findUserPasswordHash(userId);
  if (!hashedPassword) {
    return "no-password";
  }
  if (!(await compare(currentPassword, hashedPassword))) {
    return "wrong-password";
  }
  if (await compare(newPassword, hashedPassword)) {
    return "same-password";
  }

  await setUserPassword(userId, await hash(newPassword, BCRYPT_ROUNDS));
  return "success";
}

/** Deletes the user; their items, collections, tags and sessions go with them. */
export async function deleteAccount(userId: string): Promise<void> {
  await deleteUserById(userId);
}
