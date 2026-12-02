import type { Email } from "@/lib/email";
import { renderEmail } from "@/lib/email-template";

export const RESET_TOKEN_LIFETIME_HOURS = 1;

const EXPIRY = `The link works once and expires in ${RESET_TOKEN_LIFETIME_HOURS} hour.`;
const IGNORE = "If you did not ask for this, you can ignore this email.";

/**
 * The email with the reset link. `hasPassword` is false for accounts that so
 * far only sign in with GitHub, where the link sets a first password instead.
 */
export function buildPasswordResetEmail(to: string, link: string, hasPassword: boolean): Email {
  const intro = hasPassword
    ? "Use this link to choose a new password for your DevStash account."
    : "Your DevStash account signs in with GitHub. Use this link to also set a password, so you can sign in with your email too. GitHub sign-in keeps working.";
  const action = hasPassword ? "Reset password" : "Set password";

  return {
    to,
    subject: hasPassword ? "Reset your DevStash password" : "Set a password for DevStash",
    ...renderEmail({
      preheader: intro,
      heading: hasPassword ? "Reset your password" : "Set a password",
      intro,
      action: { label: action, href: link },
      notes: [EXPIRY, IGNORE],
    }),
  };
}
