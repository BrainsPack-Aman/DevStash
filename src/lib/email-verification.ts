import { getAppUrl } from "@/lib/app-url";
import { VERIFY_EMAIL_API_PATH } from "@/lib/auth-routes";
import { findUserByEmail, markEmailVerified } from "@/lib/db/users";
import {
  deleteVerificationToken,
  findVerificationToken,
  replaceVerificationToken,
} from "@/lib/db/verification-tokens";
import { sendEmail } from "@/lib/email";
import { buildVerificationEmail } from "@/lib/verification-email";
import { cooldownThreshold, createToken, hashToken } from "@/lib/verification-token";

export type VerificationResult = "success" | "invalid" | "expired";

/**
 * Emails a new verification link, replacing older ones. Does nothing within the
 * cooldown of the last one. Throws when the email cannot be sent.
 */
export async function sendVerificationEmail(email: string): Promise<void> {
  const link = new URL(VERIFY_EMAIL_API_PATH, getAppUrl());
  const { token, tokenHash, expires } = createToken();
  link.searchParams.set("token", token);

  const stored = await replaceVerificationToken(
    { identifier: email, token: tokenHash, expires },
    cooldownThreshold(),
  );
  if (!stored) {
    return;
  }

  try {
    await sendEmail(buildVerificationEmail(email, link.href));
  } catch (error) {
    // Nothing arrived, so the cooldown should not block another try.
    await deleteVerificationToken(tokenHash);
    throw error;
  }
}

/**
 * Sends a new link when the email belongs to a password account that is not yet
 * verified. Never throws or reports what it found, so callers cannot tell which
 * accounts exist.
 */
export async function requestVerificationEmail(email: string): Promise<void> {
  try {
    const user = await findUserByEmail(email);
    if (user?.hashedPassword && !user.emailVerified) {
      await sendVerificationEmail(user.email);
    }
  } catch (error) {
    console.error("Resending the verification email failed:", error);
  }
}

/** Whether the account with this (lowercase) email has been verified. */
export async function isEmailVerified(email: string): Promise<boolean> {
  const user = await findUserByEmail(email);
  return Boolean(user?.emailVerified);
}

/** Uses up the token from a verification link and marks its account verified. */
export async function verifyEmailToken(token: string): Promise<VerificationResult> {
  const record = await findVerificationToken(hashToken(token));
  if (!record) {
    return "invalid";
  }

  if (record.expires.getTime() <= Date.now()) {
    await deleteVerificationToken(record.token);
    return "expired";
  }

  // Verify first: if this fails, the link still works for another try.
  await markEmailVerified(record.identifier);
  await deleteVerificationToken(record.token);
  return "success";
}
