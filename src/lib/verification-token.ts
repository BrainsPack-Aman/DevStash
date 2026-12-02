import { createHash, randomBytes } from "node:crypto";

export const TOKEN_LIFETIME_HOURS = 24;
const TOKEN_LIFETIME_MS = TOKEN_LIFETIME_HOURS * 60 * 60 * 1000;

/** The shortest time between two verification emails to one address. */
export const RESEND_COOLDOWN_SECONDS = 60;

/** Only this hash is stored, so the database cannot be used to verify anyone. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** A new random token for the email link, its stored hash and its expiry (24 hours unless told otherwise). */
export function createToken(now = new Date(), lifetimeMs = TOKEN_LIFETIME_MS) {
  const token = randomBytes(32).toString("base64url");
  return {
    token,
    tokenHash: hashToken(token),
    expires: new Date(now.getTime() + lifetimeMs),
  };
}

/** A token expiring after this was made within the resend cooldown. */
export function cooldownThreshold(now = new Date(), lifetimeMs = TOKEN_LIFETIME_MS): Date {
  return new Date(now.getTime() + lifetimeMs - RESEND_COOLDOWN_SECONDS * 1000);
}
