import { beforeEach, describe, expect, it, vi } from "vitest";

import { findUserByEmail } from "@/lib/db/users";
import { checkRateLimit } from "@/lib/rate-limit";

import { POST } from "./route";

vi.mock("@/lib/db/users", () => ({ findUserByEmail: vi.fn(), createPasswordUser: vi.fn() }));
vi.mock("@/lib/email-verification", () => ({ sendVerificationEmail: vi.fn() }));
vi.mock("@/lib/pending-verification", () => ({ setPendingEmail: vi.fn() }));
vi.mock("@/lib/account-exists-email", () => ({ sendAccountExistsEmail: vi.fn() }));
vi.mock("@/lib/rate-limit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/rate-limit")>()),
  checkRateLimit: vi.fn(),
}));

const body = {
  name: "Test",
  email: "test@test.com",
  password: "password123",
  confirmPassword: "password123",
};

function register() {
  return POST(
    new Request("http://localhost/api/auth/register", {
      method: "POST",
      headers: { "x-forwarded-for": "1.2.3.4, 10.0.0.1" },
      body: JSON.stringify(body),
    }),
  );
}

describe("POST /api/auth/register rate limit", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("answers 429 with Retry-After and does no work once the limit is reached", async () => {
    vi.mocked(checkRateLimit).mockResolvedValue({
      success: false,
      remaining: 0,
      reset: Date.now() + 10 * 60_000,
    });

    const response = await register();

    expect(checkRateLimit).toHaveBeenCalledWith("register", "1.2.3.4");
    expect(response.status).toBe(429);
    expect(Number(response.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(await response.json()).toMatchObject({
      success: false,
      rateLimited: true,
      error: expect.stringContaining("Too many attempts"),
    });
    expect(findUserByEmail).not.toHaveBeenCalled();
  });
});
