import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { verifyEmailToken } from "@/lib/email-verification";

import { GET } from "./route";

vi.mock("@/lib/email-verification", () => ({ verifyEmailToken: vi.fn() }));

function open(query: string) {
  return GET(new NextRequest(`http://localhost/api/auth/verify-email${query}`));
}

describe("GET /api/auth/verify-email", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("goes straight to sign-in after a successful verification", async () => {
    vi.mocked(verifyEmailToken).mockResolvedValue("success");

    const response = await open("?token=abc");

    expect(verifyEmailToken).toHaveBeenCalledWith("abc");
    expect(response.status).toBe(303);
    expect(response.headers.get("Location")).toBe("/sign-in?verified=1");
  });

  it.each(["invalid", "expired"] as const)(
    "explains a link that is %s on the verify-email page",
    async (result) => {
      vi.mocked(verifyEmailToken).mockResolvedValue(result);

      const response = await open("?token=abc");

      expect(response.status).toBe(303);
      expect(response.headers.get("Location")).toBe(`/verify-email?status=${result}`);
    },
  );

  it.each(["", "?token="])("treats %j as invalid without checking", async (query) => {
    const response = await open(query);

    expect(response.headers.get("Location")).toBe("/verify-email?status=invalid");
    expect(verifyEmailToken).not.toHaveBeenCalled();
  });

  it("reports a failure without details", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(verifyEmailToken).mockRejectedValue(new Error("connection refused"));

    const response = await open("?token=abc");

    expect(response.headers.get("Location")).toBe("/verify-email?status=error");
  });
});
