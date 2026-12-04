import { findSessionVersion } from "@/lib/db/users";

// A session is checked on every request that reads it, and a page reads it several times, so the
// answer is kept briefly. A password change reaches other server instances within this time.
const CACHE_MS = 10_000;
const cache = new Map<string, { version: number | null; expires: number }>();

async function currentVersion(userId: string, now: number): Promise<number | null> {
  const cached = cache.get(userId);
  if (cached && cached.expires > now) return cached.version;

  const version = await findSessionVersion(userId);
  if (cache.size > 1000) cache.clear();
  cache.set(userId, { version, expires: now + CACHE_MS });
  return version;
}

/** Forgets the kept answer, so a change on this server shows at once. */
export function forgetSessionVersion(userId: string): void {
  cache.delete(userId);
}

/**
 * The Auth.js `jwt` callback's check. A sign-in (`isSignIn`) stamps the token with the user's
 * current version; every later read compares it. Returns null, which ends the session, when the
 * user is gone (a deleted account) or the version has moved on (the password was changed or reset).
 * Tokens issued before versions existed count as version 0.
 */
export async function checkSessionToken<T extends { sub?: string; sessionVersion?: number }>(
  token: T,
  userId: string | undefined,
  isSignIn: boolean,
  now = Date.now(),
): Promise<T | null> {
  const id = userId ?? token.sub;
  if (!id) return null;

  if (isSignIn) forgetSessionVersion(id);
  const version = await currentVersion(id, now);
  if (version === null) return null;

  if (isSignIn) return { ...token, sessionVersion: version };
  return (token.sessionVersion ?? 0) === version ? token : null;
}
