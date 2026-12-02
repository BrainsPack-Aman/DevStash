import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  clearAuthCookies,
  clearSessionCookies,
  isAuthCookie,
  isSessionCookie,
} from "@/lib/auth-cookies";

const jar = vi.hoisted(() => ({ getAll: vi.fn(), set: vi.fn() }));

vi.mock("next/headers", () => ({ cookies: async () => jar }));

const COOKIES = [
  "authjs.session-token",
  "__Secure-authjs.session-token",
  "__Secure-authjs.session-token.0",
  "__Secure-authjs.session-token.1",
  "authjs.csrf-token",
  "__Host-authjs.csrf-token",
  "authjs.callback-url",
  "__Secure-authjs.callback-url",
  "authjs.pkce.code_verifier",
  "authjs.state",
  "authjs.nonce",
  "next-auth.session-token",
  "devstash-pending-email",
  "color-theme",
  "sidebar_state",
];

beforeEach(() => {
  vi.resetAllMocks();
  jar.getAll.mockReturnValue(COOKIES.map((name) => ({ name, value: "x" })));
});

const expired = () => jar.set.mock.calls.map(([name]) => name as string);

describe("isAuthCookie", () => {
  it.each(COOKIES.slice(0, 13))("matches %s", (name) => {
    expect(isAuthCookie(name)).toBe(true);
  });

  it.each(["color-theme", "sidebar_state", "theme-mode-lime", "myauthjs.thing"])(
    "leaves %s alone",
    (name) => {
      expect(isAuthCookie(name)).toBe(false);
    },
  );
});

describe("isSessionCookie", () => {
  it("matches the session token and its chunks only", () => {
    expect(isSessionCookie("authjs.session-token")).toBe(true);
    expect(isSessionCookie("__Secure-authjs.session-token.2")).toBe(true);
    expect(isSessionCookie("authjs.state")).toBe(false);
    expect(isSessionCookie("authjs.pkce.code_verifier")).toBe(false);
  });
});

describe("clearAuthCookies", () => {
  it("expires every auth cookie and the pending-email cookie, and no others", async () => {
    await clearAuthCookies();

    expect(expired()).toEqual(COOKIES.slice(0, 13));
  });

  it("expires with Max-Age 0 on path /, and Secure for the prefixed names", async () => {
    await clearAuthCookies();

    expect(jar.set).toHaveBeenCalledWith(
      "authjs.session-token",
      "",
      expect.objectContaining({ maxAge: 0, path: "/", secure: false }),
    );
    expect(jar.set).toHaveBeenCalledWith(
      "__Host-authjs.csrf-token",
      "",
      expect.objectContaining({ maxAge: 0, path: "/", secure: true }),
    );
  });
});

describe("clearSessionCookies", () => {
  it("expires only the session cookies, leaving OAuth state and PKCE", async () => {
    await clearSessionCookies();

    expect(expired()).toEqual([
      "authjs.session-token",
      "__Secure-authjs.session-token",
      "__Secure-authjs.session-token.0",
      "__Secure-authjs.session-token.1",
      "next-auth.session-token",
    ]);
  });
});
