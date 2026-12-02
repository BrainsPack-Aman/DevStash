import { beforeEach, describe, expect, it, vi } from "vitest";

import { findUserByEmail } from "@/lib/db/users";
import { canSignInWithGitHub } from "@/lib/github-link";

vi.mock("@/lib/db/users", () => ({ findUserByEmail: vi.fn() }));

const base = { id: "u1", name: "Aman", email: "a@example.com", image: null };

beforeEach(() => {
  vi.resetAllMocks();
});

describe("canSignInWithGitHub", () => {
  it("allows an email nobody has registered", async () => {
    vi.mocked(findUserByEmail).mockResolvedValue(null);

    expect(await canSignInWithGitHub("A@Example.com")).toBe(true);
    expect(findUserByEmail).toHaveBeenCalledWith("a@example.com");
  });

  it("allows linking to a password account that verified its email", async () => {
    vi.mocked(findUserByEmail).mockResolvedValue({
      ...base,
      hashedPassword: "hash",
      emailVerified: new Date(),
    });

    expect(await canSignInWithGitHub("a@example.com")).toBe(true);
  });

  it("refuses a password account that never verified its email", async () => {
    vi.mocked(findUserByEmail).mockResolvedValue({
      ...base,
      hashedPassword: "hash",
      emailVerified: null,
    });

    expect(await canSignInWithGitHub("a@example.com")).toBe(false);
  });

  it("allows a GitHub-only user whose email was never marked verified", async () => {
    vi.mocked(findUserByEmail).mockResolvedValue({
      ...base,
      hashedPassword: null,
      emailVerified: null,
    });

    expect(await canSignInWithGitHub("a@example.com")).toBe(true);
  });

  it("allows a sign-in with no email, which Auth.js then handles itself", async () => {
    expect(await canSignInWithGitHub(null)).toBe(true);
    expect(findUserByEmail).not.toHaveBeenCalled();
  });
});
