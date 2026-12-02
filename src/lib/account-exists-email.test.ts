import { beforeEach, describe, expect, it, vi } from "vitest";

import { sendAccountExistsEmail } from "@/lib/account-exists-email";
import { replaceVerificationToken } from "@/lib/db/verification-tokens";
import { sendEmail } from "@/lib/email";

vi.mock("@/lib/db/verification-tokens", () => ({ replaceVerificationToken: vi.fn() }));
vi.mock("@/lib/email", () => ({ sendEmail: vi.fn() }));
vi.mock("@/lib/app-url", () => ({ getAppUrl: () => "https://devstash.test" }));

beforeEach(() => {
  vi.resetAllMocks();
});

describe("sendAccountExistsEmail", () => {
  it("emails sign-in and reset links, and records the cooldown", async () => {
    vi.mocked(replaceVerificationToken).mockResolvedValue(true);

    await sendAccountExistsEmail("a@example.com");

    expect(vi.mocked(replaceVerificationToken).mock.calls[0][0].identifier).toBe(
      "account-exists:a@example.com",
    );
    const email = vi.mocked(sendEmail).mock.calls[0][0];
    expect(email.to).toBe("a@example.com");
    expect(email.html).toContain("https://devstash.test/sign-in");
    expect(email.html).toContain("https://devstash.test/forgot-password");
  });

  it("sends nothing within the cooldown of the last notice", async () => {
    vi.mocked(replaceVerificationToken).mockResolvedValue(false);

    await sendAccountExistsEmail("a@example.com");

    expect(sendEmail).not.toHaveBeenCalled();
  });
});
