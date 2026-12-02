import type { Email } from "@/lib/email";
import { renderEmail } from "@/lib/email-template";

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
    ...renderEmail({
      preheader: intro,
      heading: "Confirm account deletion",
      intro,
      code,
      notes: [EXPIRY, IGNORE],
    }),
  };
}
