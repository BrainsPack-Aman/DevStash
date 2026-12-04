import { compare, hash } from "bcryptjs";

import { getAppUrl } from "@/lib/app-url";
import { RESET_PASSWORD_PATH } from "@/lib/auth-routes";
import { findUserByEmail, setUserPassword } from "@/lib/db/users";
import {
  deleteVerificationToken,
  findVerificationToken,
  replaceVerificationToken,
} from "@/lib/db/verification-tokens";
import { sendEmail } from "@/lib/email";
import { forgetSessionVersion } from "@/lib/session-version";
import { BCRYPT_ROUNDS } from "@/lib/password";
import { buildPasswordResetEmail, RESET_TOKEN_LIFETIME_HOURS } from "@/lib/password-reset-email";
import { cooldownThreshold, createToken, hashToken } from "@/lib/verification-token";

export type PasswordResetResult = "success" | "invalid" | "expired" | "same-password";

const RESET_LIFETIME_MS = RESET_TOKEN_LIFETIME_HOURS * 60 * 60 * 1000;
// Marks reset tokens in the shared VerificationToken table, so an email
// verification token can never be used here (and the reverse).
const IDENTIFIER_PREFIX = "password-reset:";

export const resetIdentifier = (email: string) => `${IDENTIFIER_PREFIX}${email}`;

/**
 * Emails a reset link to the account with this (lowercase) email, replacing
 * older links, when there is one. Does nothing for unknown addresses and within
 * the cooldown of the last link. Never throws or reports what it found, so
 * callers cannot tell which accounts exist.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  try {
    const user = await findUserByEmail(email);
    if (!user) {
      return;
    }

    const { token, tokenHash, expires } = createToken(new Date(), RESET_LIFETIME_MS);
    const stored = await replaceVerificationToken(
      { identifier: resetIdentifier(email), token: tokenHash, expires },
      cooldownThreshold(new Date(), RESET_LIFETIME_MS),
    );
    if (!stored) {
      return;
    }

    const link = new URL(RESET_PASSWORD_PATH, getAppUrl());
    link.searchParams.set("token", token);
    try {
      await sendEmail(
        buildPasswordResetEmail(user.email, link.href, Boolean(user.hashedPassword)),
      );
    } catch (error) {
      // Nothing arrived, so the cooldown should not block another try.
      await deleteVerificationToken(tokenHash);
      throw error;
    }
  } catch (error) {
    console.error("Sending the password reset email failed:", error);
  }
}

/** Whether the token from a reset link can still be used. */
export async function checkPasswordResetToken(
  token: string,
): Promise<"valid" | "invalid" | "expired"> {
  const record = await findVerificationToken(hashToken(token));
  if (!record?.identifier.startsWith(IDENTIFIER_PREFIX)) {
    return "invalid";
  }
  return record.expires.getTime() <= Date.now() ? "expired" : "valid";
}

/**
 * Sets the new password for the account the token was made for and uses the
 * token up. Accounts that only had GitHub get their first password this way.
 */
export async function completePasswordReset(
  token: string,
  password: string,
): Promise<PasswordResetResult> {
  const tokenHash = hashToken(token);
  const record = await findVerificationToken(tokenHash);
  if (!record?.identifier.startsWith(IDENTIFIER_PREFIX)) {
    return "invalid";
  }
  if (record.expires.getTime() <= Date.now()) {
    await deleteVerificationToken(tokenHash);
    return "expired";
  }

  const user = await findUserByEmail(record.identifier.slice(IDENTIFIER_PREFIX.length));
  if (!user) {
    await deleteVerificationToken(tokenHash);
    return "invalid";
  }

  // Reusing the current password is not a reset. The token stays usable.
  if (user.hashedPassword && (await compare(password, user.hashedPassword))) {
    return "same-password";
  }

  // Set the password first: if this fails, the link still works for another try.
  await setUserPassword(user.id, await hash(password, BCRYPT_ROUNDS));
  forgetSessionVersion(user.id);
  await deleteVerificationToken(tokenHash);
  return "success";
}
