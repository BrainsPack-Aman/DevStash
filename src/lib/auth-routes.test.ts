import { describe, expect, it } from "vitest";

import { isGuestOnlyPath } from "@/lib/auth-routes";

describe("isGuestOnlyPath", () => {
  it("is true for the sign-in and register pages", () => {
    expect(isGuestOnlyPath("/sign-in")).toBe(true);
    expect(isGuestOnlyPath("/register")).toBe(true);
    expect(isGuestOnlyPath("/sign-in/")).toBe(true);
  });

  it("is false for the other auth pages and the app", () => {
    for (const path of [
      "/forgot-password",
      "/reset-password",
      "/verify-email",
      "/dashboard",
      "/profile",
      "/settings",
      "/sign-in-help",
    ]) {
      expect(isGuestOnlyPath(path)).toBe(false);
    }
  });
});
