export interface VerifyEmailContent {
  title: string;
  message: string;
  // Verified accounts get a way to sign in; the others can ask for a new link.
  verified: boolean;
}

const DEFAULT_CONTENT: VerifyEmailContent = {
  title: "Verify your email",
  message: "Open the link we emailed you, or ask for a new one.",
  verified: false,
};

const CONTENT: Record<string, VerifyEmailContent> = {
  sent: {
    title: "Check your inbox",
    message: "Open the link we emailed you. It opens a new tab where you can sign in.",
    verified: false,
  },
  "send-failed": {
    title: "Email not sent",
    message: "Your account was created, but the email could not be sent. Try again below.",
    verified: false,
  },
  success: {
    title: "Email verified",
    message: "Your email address is confirmed. You can sign in now.",
    verified: true,
  },
  invalid: {
    title: "Link not valid",
    message: "This link is invalid or already used. If you have verified your email, sign in.",
    verified: false,
  },
  expired: {
    title: "Link expired",
    message: "This link is too old. Ask for a new one below.",
    verified: false,
  },
  error: {
    title: "Something went wrong",
    message: "We could not verify your email. Open the link again, or ask for a new one.",
    verified: false,
  },
};

// For the tab that registered, once the emailed link has been used: the tab that
// link opened is where the person signs in.
const CONTINUE_IN_LINK_TAB =
  "Your email is verified. Continue in the tab you opened from your email, and close this one.";

/**
 * What the verify-email page says for the `status` in its address.
 * `registeredHere` means this browser is the one that registered.
 */
export function getVerifyEmailContent(
  status: string | string[] | undefined,
  registeredHere = false,
): VerifyEmailContent {
  const content =
    typeof status === "string" && Object.hasOwn(CONTENT, status)
      ? CONTENT[status]
      : DEFAULT_CONTENT;
  return content.verified && registeredHere
    ? { ...content, message: CONTINUE_IN_LINK_TAB }
    : content;
}
