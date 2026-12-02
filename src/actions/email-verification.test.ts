import { after } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { checkPendingVerification, resendVerificationEmail } from "@/actions/email-verification";
import { isEmailVerified, requestVerificationEmail } from "@/lib/email-verification";
import { getPendingEmail } from "@/lib/pending-verification";

vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/email-verification", () => ({
  isEmailVerified: vi.fn(),
  requestVerificationEmail: vi.fn(),
}));
vi.mock("@/lib/pending-verification", () => ({ getPendingEmail: vi.fn() }));

function form(email: string) {
  const data = new FormData();
  data.set("email", email);
  return data;
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("checkPendingVerification", () => {
  it.each([true, false])("answers %s for the email waiting in this browser", async (verified) => {
    vi.mocked(getPendingEmail).mockResolvedValue("a@example.com");
    vi.mocked(isEmailVerified).mockResolvedValue(verified);

    expect(await checkPendingVerification()).toBe(verified);
    expect(isEmailVerified).toHaveBeenCalledWith("a@example.com");
  });

  it("answers false without a waiting email", async () => {
    vi.mocked(getPendingEmail).mockResolvedValue(null);

    expect(await checkPendingVerification()).toBe(false);
    expect(isEmailVerified).not.toHaveBeenCalled();
  });

  it("answers false when the check fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(getPendingEmail).mockResolvedValue("a@example.com");
    vi.mocked(isEmailVerified).mockRejectedValue(new Error("connection refused"));

    expect(await checkPendingVerification()).toBe(false);
  });
});

describe("resendVerificationEmail", () => {
  it("returns a field error for a bad email", async () => {
    expect(await resendVerificationEmail(null, form("nope"))).toEqual({
      success: false,
      fieldErrors: { email: "Enter a valid email address." },
    });
    expect(after).not.toHaveBeenCalled();
  });

  it("answers first and sends to the cleaned email afterwards", async () => {
    expect(await resendVerificationEmail(null, form(" A@Example.com "))).toEqual({
      success: true,
    });
    expect(requestVerificationEmail).not.toHaveBeenCalled();

    const [task] = vi.mocked(after).mock.calls[0];
    await (task as () => Promise<void>)();
    expect(requestVerificationEmail).toHaveBeenCalledWith("a@example.com");
  });
});
