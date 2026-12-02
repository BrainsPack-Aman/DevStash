import { cookies } from "next/headers";

import { PENDING_EMAIL_COOKIE } from "@/lib/pending-verification";

// Auth.js cookies: authjs.session-token (chunked as .0, .1, ...), csrf-token,
// callback-url, pkce.code_verifier, state, nonce. Over HTTPS they carry a
// __Secure- or __Host- prefix. The next-auth. prefix is the pre-v5 name.
const AUTH_COOKIE = /^(?:__Secure-|__Host-)?(?:authjs|next-auth)\./;
const SESSION_COOKIE = /^(?:__Secure-|__Host-)?(?:authjs|next-auth)\.session-token(?:\.\d+)?$/;

export const isAuthCookie = (name: string) => AUTH_COOKIE.test(name) || name === PENDING_EMAIL_COOKIE;
export const isSessionCookie = (name: string) => SESSION_COOKIE.test(name);

async function expireCookies(matches: (name: string) => boolean): Promise<void> {
  const jar = await cookies();
  for (const { name } of jar.getAll()) {
    if (matches(name)) {
      // A prefixed cookie is only accepted (and so only expired) with Secure and path "/".
      jar.set(name, "", { maxAge: 0, path: "/", secure: name.startsWith("__"), httpOnly: true });
    }
  }
}

/**
 * Expires every cookie the sign-in machinery set: the session (and its chunks),
 * the CSRF token, the callback URL, the OAuth state, PKCE and nonce, and the
 * cookie that remembers an address waiting for verification. Other cookies, such
 * as the sidebar and theme ones, are left alone.
 */
export function clearAuthCookies(): Promise<void> {
  return expireCookies(isAuthCookie);
}

/**
 * Expires only the session cookie. Used before an OAuth sign-in starts, so an old
 * session cannot stay behind if the new sign-in fails, nor have the new account
 * linked to it. The OAuth state and PKCE cookies must stay out of this.
 */
export function clearSessionCookies(): Promise<void> {
  return expireCookies(isSessionCookie);
}
