import { cookies } from "next/headers";

import { resendVerificationSchema } from "@/lib/auth-schemas";
import { TOKEN_LIFETIME_HOURS } from "@/lib/verification-token";

const COOKIE_NAME = "devstash-pending-email";

/**
 * Remembers, in this browser, which address registered and is waiting to be
 * verified. A cookie keeps it out of the URL, and so out of history and logs.
 */
export async function setPendingEmail(email: string): Promise<void> {
  (await cookies()).set(COOKIE_NAME, email, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: TOKEN_LIFETIME_HOURS * 60 * 60,
    path: "/",
  });
}

/** The address waiting to be verified, or null. The browser can edit cookies. */
export async function getPendingEmail(): Promise<string | null> {
  const value = (await cookies()).get(COOKIE_NAME)?.value;
  const parsed = resendVerificationSchema.safeParse({ email: value });
  return parsed.success ? parsed.data.email : null;
}
