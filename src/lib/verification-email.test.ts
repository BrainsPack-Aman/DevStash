import { describe, expect, it } from "vitest";

import { buildVerificationEmail } from "@/lib/verification-email";

const link = "http://localhost:3000/api/auth/verify-email?token=abc&x=1";

describe("buildVerificationEmail", () => {
  const email = buildVerificationEmail("a@example.com", link);

  it("is addressed to the new user", () => {
    expect(email.to).toBe("a@example.com");
    expect(email.subject).toBe("Verify your email for DevStash");
  });

  it("has the link in both versions, escaped in the HTML", () => {
    expect(email.text).toContain(link);
    expect(email.html).toContain(
      'href="http://localhost:3000/api/auth/verify-email?token=abc&amp;x=1"',
    );
  });

  it("says when the link expires and that it can be ignored", () => {
    for (const body of [email.text, email.html]) {
      expect(body).toContain("expires in 24 hours");
      expect(body).toContain("If you did not register, you can ignore this email.");
    }
  });
});
