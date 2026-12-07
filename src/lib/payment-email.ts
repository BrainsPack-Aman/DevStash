import { getAppUrl } from "@/lib/app-url";
import { type Email, sendEmail } from "@/lib/email";
import { renderEmail } from "@/lib/email-template";
import { PRO_PLANS, type ProPlan } from "@/lib/plans";

export interface ProPayment {
  email: string;
  name: string | null;
  plan: ProPlan;
  paymentId: string;
  proExpiresAt: Date;
}

/** The receipt and welcome sent after a verified payment for Pro. */
export function buildProWelcomeEmail(payment: ProPayment, appUrl: string): Email {
  const { label, amount } = PRO_PLANS[payment.plan];
  const firstName = payment.name?.trim().split(/\s+/)[0];
  const until = payment.proExpiresAt.toLocaleDateString("en-IN", { dateStyle: "long", timeZone: "Asia/Kolkata" });
  const intro = `${firstName ? `Hi ${firstName}, your` : "Your"} payment went through and DevStash Pro is active until ${until}.`;

  return {
    to: payment.email,
    subject: "Welcome to DevStash Pro",
    ...renderEmail({
      preheader: intro,
      heading: "Welcome to DevStash Pro",
      intro,
      action: { label: "Open DevStash", href: new URL("/dashboard", appUrl).href },
      notes: [
        "Getting started: create a new item and let AI fill write its title, description and tags. With Pro there is no limit on it.",
        "Group related items into collections, and star the ones you use most to find them under Favorites.",
        `Receipt: ${label} plan, ₹${(amount / 100).toLocaleString("en-IN")}. Payment ID: ${payment.paymentId}.`,
        "This was a one-time payment and does not renew by itself. You can see your plan in Settings.",
      ],
    }),
  };
}

/** Never throws: the payment has already been applied, so a failed email is only logged. */
export async function sendProWelcomeEmail(payment: ProPayment): Promise<void> {
  try {
    await sendEmail(buildProWelcomeEmail(payment, getAppUrl()));
  } catch (error) {
    console.error("Sending the Pro welcome email failed:", error);
  }
}
