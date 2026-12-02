import type { Email } from "@/lib/email";

export const RESET_TOKEN_LIFETIME_HOURS = 1;

const EXPIRY = `The link works once and expires in ${RESET_TOKEN_LIFETIME_HOURS} hour.`;
const IGNORE = "If you did not ask for this, you can ignore this email.";

/**
 * The email with the reset link. `hasPassword` is false for accounts that so
 * far only sign in with GitHub, where the link sets a first password instead.
 */
export function buildPasswordResetEmail(to: string, link: string, hasPassword: boolean): Email {
  const href = link.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
  const intro = hasPassword
    ? "Use this link to choose a new password for your DevStash account."
    : "Your DevStash account signs in with GitHub. Use this link to also set a password, so you can sign in with your email too. GitHub sign-in keeps working.";
  const action = hasPassword ? "Reset password" : "Set password";

  return {
    to,
    subject: hasPassword ? "Reset your DevStash password" : "Set a password for DevStash",
    text: `${intro}\n\n${link}\n\n${EXPIRY} ${IGNORE}`,
    html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#111">
  <p>${intro}</p>
  <p><a href="${href}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#111;color:#fff;text-decoration:none">${action}</a></p>
  <p style="font-size:14px;color:#555">Or open this link:<br><a href="${href}">${href}</a></p>
  <p style="font-size:14px;color:#555">${EXPIRY} ${IGNORE}</p>
</div>`,
  };
}
