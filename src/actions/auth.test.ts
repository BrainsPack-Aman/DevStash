import { AuthError } from "next-auth";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { signInWithCredentials, signInWithGitHub, signOutUser } from "@/actions/auth";
import { redirect } from "next/navigation";

import { signIn, signOut } from "@/auth";
import { clearAuthCookies, clearSessionCookies } from "@/lib/auth-cookies";
import {
  EMAIL_NOT_VERIFIED_MESSAGE,
  INVALID_CREDENTIALS_MESSAGE,
  SIGN_IN_FAILED_MESSAGE,
} from "@/lib/auth-errors";

// next-auth itself only loads inside Next.js, so only the error class is stood in.
vi.mock("next-auth", () => ({
  AuthError: class AuthError extends Error {
    type = "";
  },
}));
vi.mock("@/auth", () => ({ signIn: vi.fn(), signOut: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/auth-cookies", () => ({ clearAuthCookies: vi.fn(), clearSessionCookies: vi.fn() }));

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) {
    data.set(key, value);
  }
  return data;
}

function authError(type: AuthError["type"]) {
  const error = new AuthError();
  error.type = type;
  return error;
}

const credentials = { email: " Brad@Example.com ", password: "password123" };

beforeEach(() => {
  vi.resetAllMocks();
});

describe("signInWithCredentials", () => {
  it("returns field errors without trying to sign in", async () => {
    const result = await signInWithCredentials(null, form({ email: "nope", password: "" }));

    expect(result).toEqual({
      success: false,
      fieldErrors: { email: "Enter a valid email address.", password: "Password is required." },
    });
    expect(signIn).not.toHaveBeenCalled();
  });

  it("signs in with the cleaned email and goes to the dashboard", async () => {
    await signInWithCredentials(null, form({ ...credentials, callbackUrl: "" }));

    expect(signIn).toHaveBeenCalledWith("credentials", {
      email: "brad@example.com",
      password: "password123",
      redirectTo: "/dashboard",
    });
  });

  it("keeps the page the visitor was heading to", async () => {
    await signInWithCredentials(null, form({ ...credentials, callbackUrl: "/dashboard/x" }));

    expect(signIn).toHaveBeenCalledWith(
      "credentials",
      expect.objectContaining({ redirectTo: "/dashboard/x" }),
    );
  });

  it("reports a wrong email or password", async () => {
    vi.mocked(signIn).mockRejectedValue(authError("CredentialsSignin"));

    expect(await signInWithCredentials(null, form(credentials))).toEqual({
      success: false,
      error: INVALID_CREDENTIALS_MESSAGE,
    });
  });

  it("says when the email is not verified, and which one", async () => {
    const error = Object.assign(authError("CredentialsSignin"), { code: "email_not_verified" });
    vi.mocked(signIn).mockRejectedValue(error);

    expect(await signInWithCredentials(null, form(credentials))).toEqual({
      success: false,
      error: EMAIL_NOT_VERIFIED_MESSAGE,
      unverifiedEmail: "brad@example.com",
    });
  });

  it("reports other authentication failures", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(signIn).mockRejectedValue(authError("CallbackRouteError"));

    expect(await signInWithCredentials(null, form(credentials))).toEqual({
      success: false,
      error: SIGN_IN_FAILED_MESSAGE,
    });
  });

  it("lets the redirect after a successful sign-in through", async () => {
    const redirect = new Error("NEXT_REDIRECT");
    vi.mocked(signIn).mockRejectedValue(redirect);

    await expect(signInWithCredentials(null, form(credentials))).rejects.toBe(redirect);
  });

  it("shows the rate limit message when the sign-in check refuses the attempt", async () => {
    const error = Object.assign(authError("CredentialsSignin"), { code: "rate_limited" });
    vi.mocked(signIn).mockRejectedValue(error);

    expect(await signInWithCredentials(null, form(credentials))).toMatchObject({
      success: false,
      rateLimited: true,
      error: expect.stringContaining("Too many attempts"),
    });
  });
});

describe("signInWithGitHub", () => {
  it("starts GitHub sign-in", async () => {
    await signInWithGitHub(form({}));

    expect(signIn).toHaveBeenCalledWith("github", { redirectTo: "/dashboard" });
  });

  it("drops an earlier session before starting", async () => {
    const order: string[] = [];
    vi.mocked(clearSessionCookies).mockImplementation(async () => void order.push("clear"));
    vi.mocked(signIn).mockImplementation(async () => void order.push("sign-in"));

    await signInWithGitHub(form({}));

    expect(order).toEqual(["clear", "sign-in"]);
  });
});

describe("signOutUser", () => {
  it("signs out, clears every auth cookie and goes to the sign-in page", async () => {
    const order: string[] = [];
    vi.mocked(signOut).mockImplementation(async () => void order.push("sign-out"));
    vi.mocked(clearAuthCookies).mockImplementation(async () => void order.push("clear"));
    vi.mocked(redirect).mockImplementation(() => {
      order.push("redirect");
      throw new Error("NEXT_REDIRECT");
    });

    await expect(signOutUser()).rejects.toThrow("NEXT_REDIRECT");

    expect(signOut).toHaveBeenCalledWith({ redirect: false });
    expect(redirect).toHaveBeenCalledWith("/sign-in");
    expect(order).toEqual(["sign-out", "clear", "redirect"]);
  });
});
