import { randomInt } from "node:crypto";

import { buildAccountDeletionEmail, DELETION_CODE_LIFETIME_MINUTES } from "@/lib/account-deletion-email";
import {
  deleteVerificationToken,
  deleteVerificationTokensByIdentifier,
  findVerificationToken,
  replaceVerificationToken,
} from "@/lib/db/verification-tokens";
import { sendEmail } from "@/lib/email";
import { cooldownThreshold, hashToken } from "@/lib/verification-token";

export type DeletionCodeRequestResult = "sent" | "cooldown" | "failed";
export type DeletionCodeCheckResult = "valid" | "invalid" | "expired";

const CODE_LIFETIME_MS = DELETION_CODE_LIFETIME_MINUTES * 60 * 1000;
// Marks these codes in the shared VerificationToken table, so a verification or
// reset token can never be used here (and the reverse).
const IDENTIFIER_PREFIX = "account-delete:";

export const deletionIdentifier = (userId: string) => `${IDENTIFIER_PREFIX}${userId}`;

// The token column is unique across all users, and a bare hash of a six-digit
// code would collide, so the user id is part of what is hashed.
const hashCode = (userId: string, code: string) => hashToken(`${userId}:${code}`);

/** A random six-digit code, zeros included ("004217"). */
export function generateDeletionCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

/**
 * Emails a new deletion code to the signed-in user, replacing an older one.
 * Within the cooldown of the last code nothing is sent.
 */
export async function requestDeletionCode(
  userId: string,
  email: string,
): Promise<DeletionCodeRequestResult> {
  const code = generateDeletionCode();
  const tokenHash = hashCode(userId, code);
  try {
    const stored = await replaceVerificationToken(
      {
        identifier: deletionIdentifier(userId),
        token: tokenHash,
        expires: new Date(Date.now() + CODE_LIFETIME_MS),
      },
      cooldownThreshold(new Date(), CODE_LIFETIME_MS),
    );
    if (!stored) {
      return "cooldown";
    }

    try {
      await sendEmail(buildAccountDeletionEmail(email, code));
    } catch (error) {
      // Nothing arrived, so the cooldown should not block another try.
      await deleteVerificationToken(tokenHash);
      throw error;
    }
    return "sent";
  } catch (error) {
    console.error("Sending the account deletion code failed:", error);
    return "failed";
  }
}

/**
 * Checks the code the user typed and uses it up. A wrong code also uses up the
 * stored one, so guessing costs a new email (and its cooldown) every time.
 */
export async function verifyDeletionCode(
  userId: string,
  code: string,
): Promise<DeletionCodeCheckResult> {
  const identifier = deletionIdentifier(userId);
  const tokenHash = hashCode(userId, code);
  const record = await findVerificationToken(tokenHash);

  if (record?.identifier !== identifier) {
    await deleteVerificationTokensByIdentifier(identifier);
    return "invalid";
  }
  if (record.expires.getTime() <= Date.now()) {
    await deleteVerificationToken(tokenHash);
    return "expired";
  }
  // Already gone means another request used it first.
  return (await deleteVerificationToken(tokenHash)) ? "valid" : "invalid";
}
