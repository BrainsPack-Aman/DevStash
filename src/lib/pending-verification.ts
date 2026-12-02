import { createHmac, timingSafeEqual } from "node:crypto";

import { cookies } from "next/headers";

import { resendVerificationSchema } from "@/lib/auth-schemas";
import { TOKEN_LIFETIME_HOURS } from "@/lib/verification-token";

export const PENDING_EMAIL_COOKIE = "devstash-pending-email";
const COOKIE_NAME = PENDING_EMAIL_COOKIE;

function sign(email: string): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET is not set.");
  }
  return createHmac("sha256", secret).update(`pending-email:${email}`).digest("base64url");
}

/**
 * Remembers, in this browser, which address registered and is waiting to be
 * verified. A cookie keeps it out of the URL, and so out of history and logs.
 * The value is signed, so the browser cannot swap in another address.
 */
export async function setPendingEmail(email: string): Promise<void> {
  (await cookies()).set(COOKIE_NAME, `${email}.${sign(email)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: TOKEN_LIFETIME_HOURS * 60 * 60,
    path: "/",
  });
}

/** The address waiting to be verified, or null. A cookie with a bad signature counts as none. */
export async function getPendingEmail(): Promise<string | null> {
  const value = (await cookies()).get(COOKIE_NAME)?.value;
  const separator = value?.lastIndexOf(".") ?? -1;
  if (!value || separator < 1) {
    return null;
  }

  const email = value.slice(0, separator);
  const given = Buffer.from(value.slice(separator + 1));
  const expected = Buffer.from(sign(email));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return null;
  }

  const parsed = resendVerificationSchema.safeParse({ email });
  return parsed.success ? parsed.data.email : null;
}
