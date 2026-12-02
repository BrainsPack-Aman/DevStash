import { getAppUrl } from "@/lib/app-url";
import { FORGOT_PASSWORD_PATH, SIGN_IN_PATH } from "@/lib/auth-routes";
import { createToken, cooldownThreshold, RESEND_COOLDOWN_SECONDS } from "@/lib/verification-token";
import { replaceVerificationToken } from "@/lib/db/verification-tokens";
import { sendEmail } from "@/lib/email";
import type { Email } from "@/lib/email";
import { renderEmail } from "@/lib/email-template";

const INTRO =
  "Someone tried to create a DevStash account with this email address, but you already have one. Sign in, or reset your password if you have forgotten it.";
const IGNORE = "If this was not you, you can ignore this email. Your account has not changed.";

const COOLDOWN_MS = RESEND_COOLDOWN_SECONDS * 1000;

/** The email sent instead of a verification link when the address is already registered. */
export function buildAccountExistsEmail(to: string, signInLink: string, resetLink: string): Email {
  return {
    to,
    subject: "You already have a DevStash account",
    ...renderEmail({
      preheader: INTRO,
      heading: "You already have an account",
      intro: INTRO,
      action: { label: "Sign in", href: signInLink },
      notes: [`Forgot your password? Reset it here: ${resetLink}`, IGNORE],
    }),
  };
}

/**
 * Tells the owner of an existing account that someone tried to register with
 * their address. Does nothing within the resend cooldown of the last notice, so
 * the register form cannot be used to flood an inbox. Throws when sending fails.
 */
export async function sendAccountExistsEmail(email: string): Promise<void> {
  // A short-lived row only marks the cooldown; it is never used as a link.
  const { tokenHash, expires } = createToken(new Date(), COOLDOWN_MS);
  const stored = await replaceVerificationToken(
    { identifier: `account-exists:${email}`, token: tokenHash, expires },
    cooldownThreshold(new Date(), COOLDOWN_MS),
  );
  if (!stored) {
    return;
  }

  const base = getAppUrl();
  await sendEmail(
    buildAccountExistsEmail(
      email,
      new URL(SIGN_IN_PATH, base).href,
      new URL(FORGOT_PASSWORD_PATH, base).href,
    ),
  );
}
