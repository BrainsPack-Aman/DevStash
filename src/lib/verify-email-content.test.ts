import { describe, expect, it } from "vitest";

import { getVerifyEmailContent } from "@/lib/verify-email-content";

describe("getVerifyEmailContent", () => {
  it("offers sign-in only after a successful verification", () => {
    expect(getVerifyEmailContent("success").verified).toBe(true);
    for (const status of ["sent", "send-failed", "invalid", "expired", "error"]) {
      expect(getVerifyEmailContent(status).verified).toBe(false);
    }
  });

  it("sends the tab that registered on to the tab the link opened", () => {
    expect(getVerifyEmailContent("success", true).message).toMatch(
      /Continue in the tab you opened from your email/,
    );
    expect(getVerifyEmailContent("success").message).toBe(
      "Your email address is confirmed. You can sign in now.",
    );
    expect(getVerifyEmailContent("expired", true)).toEqual(getVerifyEmailContent("expired"));
  });

  it.each([undefined, "nope", "toString", ["success", "success"]])(
    "uses the default for %j",
    (status) => {
      expect(getVerifyEmailContent(status).title).toBe("Verify your email");
    },
  );
});
