import type { Email } from "@/lib/email";

export const DELETION_CODE_LIFETIME_MINUTES = 10;

const EXPIRY = `The code works once and expires in ${DELETION_CODE_LIFETIME_MINUTES} minutes.`;
const IGNORE =
  "If you did not ask to delete your account, ignore this email and consider changing your password.";

/** The email with the code that confirms deleting the account. */
export function buildAccountDeletionEmail(to: string, code: string): Email {
  const intro = "Use this code to confirm deleting your DevStash account. Deleting is permanent.";

  return {
    to,
    subject: "Your DevStash account deletion code",
    text: `${intro}\n\n${code}\n\n${EXPIRY} ${IGNORE}`,
    html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#111">
  <p>${intro}</p>
  <p style="font-size:32px;font-weight:bold;letter-spacing:8px;margin:16px 0">${code}</p>
  <p style="font-size:14px;color:#555">${EXPIRY} ${IGNORE}</p>
</div>`,
  };
}
