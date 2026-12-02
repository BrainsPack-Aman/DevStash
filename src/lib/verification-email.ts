import type { Email } from "@/lib/email";
import { TOKEN_LIFETIME_HOURS } from "@/lib/verification-token";

const INTRO = "Confirm your email address to finish creating your DevStash account.";
const EXPIRY = `The link works once and expires in ${TOKEN_LIFETIME_HOURS} hours.`;
const IGNORE = "If you did not register, you can ignore this email.";

/**
 * The email with the verification link. It holds nothing the person registering
 * typed, so the form cannot be used to send someone else a message.
 */
export function buildVerificationEmail(to: string, link: string): Email {
  const href = link.replaceAll("&", "&amp;").replaceAll('"', "&quot;");

  return {
    to,
    subject: "Verify your email for DevStash",
    text: `${INTRO}\n\n${link}\n\n${EXPIRY} ${IGNORE}`,
    html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#111">
  <p>${INTRO}</p>
  <p><a href="${href}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#111;color:#fff;text-decoration:none">Verify email</a></p>
  <p style="font-size:14px;color:#555">Or open this link:<br><a href="${href}">${href}</a></p>
  <p style="font-size:14px;color:#555">${EXPIRY} ${IGNORE}</p>
</div>`,
  };
}
