import { describe, expect, it } from "vitest";

import {
  getSignInErrorMessage,
  INVALID_CREDENTIALS_MESSAGE,
  SIGN_IN_FAILED_MESSAGE,
} from "@/lib/auth-errors";

describe("getSignInErrorMessage", () => {
  it("returns nothing without an error code", () => {
    expect(getSignInErrorMessage(undefined)).toBeNull();
    expect(getSignInErrorMessage("")).toBeNull();
  });

  it("explains known codes", () => {
    expect(getSignInErrorMessage("CredentialsSignin")).toBe(INVALID_CREDENTIALS_MESSAGE);
    expect(getSignInErrorMessage("OAuthAccountNotLinked")).toContain("already exists");
  });

  it("uses a general message for anything else", () => {
    expect(getSignInErrorMessage("Configuration")).toBe(SIGN_IN_FAILED_MESSAGE);
    expect(getSignInErrorMessage("toString")).toBe(SIGN_IN_FAILED_MESSAGE);
  });
});
