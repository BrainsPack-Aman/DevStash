import { afterEach, describe, expect, it, vi } from "vitest";

import { registerAccount } from "@/lib/register-account";

const input = {
  name: "Brad Traversy",
  email: "brad@example.com",
  password: "password123",
  confirmPassword: "password123",
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("registerAccount", () => {
  it("posts the input to the register API and returns its answer", async () => {
    const body = { success: false, error: "An account with this email already exists." };
    const fetchMock = vi.fn().mockResolvedValue(Response.json(body, { status: 409 }));
    vi.stubGlobal("fetch", fetchMock);

    expect(await registerAccount(input)).toEqual(body);
    expect(fetchMock).toHaveBeenCalledWith("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
  });

  it("returns a failure when the request cannot be made", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));

    expect(await registerAccount(input)).toMatchObject({ success: false });
  });

  it("returns a failure when the answer is not JSON", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>", { status: 502 })));

    expect(await registerAccount(input)).toMatchObject({ success: false });
  });
});
