import { compare, hash } from "bcryptjs";

import { deleteUserAssets, isCloudinaryConfigured } from "@/lib/cloudinary";
import { findUserPasswordHash, deleteUserById, setUserPassword, setUserPasswordIfNone } from "@/lib/db/users";
import { BCRYPT_ROUNDS } from "@/lib/password";
import { forgetSessionVersion } from "@/lib/session-version";

export type ChangePasswordResult = "success" | "no-password" | "wrong-password" | "same-password";

/**
 * Changes the password of a signed-in user who knows the current one. Accounts
 * without a password (GitHub only) cannot use this; they use setPassword.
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
  forgetSessionVersion(userId);
  return "success";
}

export type SetPasswordResult = "success" | "has-password";

/**
 * Gives a signed-in account that has no password (GitHub only) its first one.
 * An account that already has a password must use changePassword, which asks
 * for the current one.
 */
export async function setPassword(userId: string, newPassword: string): Promise<SetPasswordResult> {
  const saved = await setUserPasswordIfNone(userId, await hash(newPassword, BCRYPT_ROUNDS));
  return saved ? "success" : "has-password";
}

/**
 * Deletes the user; their items, collections, tags and sessions go with them. Their uploaded
 * files are removed from Cloudinary first, and the account stays if that fails, because the
 * references to the files are lost with the item rows.
 */
export async function deleteAccount(userId: string): Promise<void> {
  if (isCloudinaryConfigured()) {
    await deleteUserAssets(userId);
  }
  await deleteUserById(userId);
  forgetSessionVersion(userId);
}
