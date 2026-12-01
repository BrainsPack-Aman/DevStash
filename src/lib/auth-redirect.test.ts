import { describe, expect, it } from "vitest";

import { redirectAfterSignIn } from "@/lib/auth-redirect";

const baseUrl = "http://localhost:3000";
const dashboard = `${baseUrl}/dashboard`;

describe("redirectAfterSignIn", () => {
  it.each([baseUrl, `${baseUrl}/`, "/"])("sends the default %s to the dashboard", (url) => {
    expect(redirectAfterSignIn({ url, baseUrl })).toBe(dashboard);
  });

  it.each(["/dashboard/settings?tab=a", `${baseUrl}/dashboard/settings?tab=a`])(
    "keeps the page on this site: %s",
    (url) => {
      expect(redirectAfterSignIn({ url, baseUrl })).toBe(`${baseUrl}/dashboard/settings?tab=a`);
    },
  );

  it.each([
    "https://evil.example/steal",
    "//evil.example/steal",
    `${baseUrl}.evil.example/`,
    "http://[invalid",
  ])("refuses to leave the site: %s", (url) => {
    expect(redirectAfterSignIn({ url, baseUrl })).toBe(dashboard);
  });
});
