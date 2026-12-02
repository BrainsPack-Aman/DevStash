import type { Email } from "@/lib/email";
import { renderEmail } from "@/lib/email-template";
import { TOKEN_LIFETIME_HOURS } from "@/lib/verification-token";

const INTRO = "Confirm your email address to finish creating your DevStash account.";
const EXPIRY = `The link works once and expires in ${TOKEN_LIFETIME_HOURS} hours.`;
const IGNORE = "If you did not register, you can ignore this email.";

/**
 * The email with the verification link. It holds nothing the person registering
 * typed, so the form cannot be used to send someone else a message.
 */
export function buildVerificationEmail(to: string, link: string): Email {
  return {
    to,
    subject: "Verify your email for DevStash",
    ...renderEmail({
      preheader: INTRO,
      heading: "Verify your email",
      intro: INTRO,
      action: { label: "Verify email", href: link },
      notes: [EXPIRY, IGNORE],
    }),
  };
}
