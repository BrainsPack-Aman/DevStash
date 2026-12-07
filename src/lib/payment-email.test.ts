import { afterEach, describe, expect, it, vi } from "vitest";

import { sendEmail } from "@/lib/email";
import { buildProWelcomeEmail, type ProPayment, sendProWelcomeEmail } from "@/lib/payment-email";

vi.mock("@/lib/email", () => ({ sendEmail: vi.fn() }));

const payment: ProPayment = {
  email: "demo@devstash.io",
  name: "Demo User",
  plan: "monthly",
  paymentId: "pay_123",
  proExpiresAt: new Date("2027-01-06T05:42:00Z"),
};

afterEach(() => vi.restoreAllMocks());

describe("buildProWelcomeEmail", () => {
  it("carries the receipt, the expiry date and a link to the app", () => {
    const email = buildProWelcomeEmail(payment, "https://app.example.com");

    expect(email.to).toBe("demo@devstash.io");
    expect(email.text).toContain("Hi Demo, your payment went through");
    expect(email.text).toContain("6 January 2027");
    expect(email.text).toContain("₹699");
    expect(email.text).toContain("pay_123");
    expect(email.text).toContain("https://app.example.com/dashboard");
  });
});

describe("sendProWelcomeEmail", () => {
  it("does not throw when sending fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(sendEmail).mockRejectedValue(new Error("down"));

    await expect(sendProWelcomeEmail(payment)).resolves.toBeUndefined();
  });
});
