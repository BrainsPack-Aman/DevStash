import { Resend } from "resend";

// Resend's shared test sender. It only delivers to the Resend account owner's
// own address until EMAIL_FROM uses a domain verified in Resend.
const DEFAULT_FROM = "DevStash <onboarding@resend.dev>";

export interface Email {
  to: string;
  subject: string;
  html: string;
  text: string;
}

/** Sends an email through Resend. Throws when it is not accepted. */
export async function sendEmail(email: Email): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not set.");
  }

  const from = process.env.EMAIL_FROM || DEFAULT_FROM;
  const { error } = await new Resend(apiKey).emails.send({ from, ...email });
  if (error) {
    throw new Error(`Resend rejected the email (${error.name}): ${error.message}`);
  }
}
