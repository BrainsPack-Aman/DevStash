import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { headers } from "next/headers";

/** The limits for each protected action: attempts allowed per window. */
export const RATE_LIMITS = {
  login: { attempts: 5, window: "15 m" },
  register: { attempts: 3, window: "1 h" },
  forgotPassword: { attempts: 3, window: "1 h" },
  resetPassword: { attempts: 5, window: "15 m" },
  resendVerification: { attempts: 3, window: "15 m" },
  linkMetadata: { attempts: 30, window: "1 m" },
  aiSuggest: { attempts: 10, window: "1 m" },
  upload: { attempts: 20, window: "10 m" },
  createCollection: { attempts: 20, window: "10 m" },
  download: { attempts: 120, window: "1 m" },
  payment: { attempts: 20, window: "10 m" },
} as const;

export type RateLimitName = keyof typeof RATE_LIMITS;

export interface RateLimitResult {
  success: boolean;
  remaining: number;
  /** When the window frees up again, in milliseconds since the epoch. */
  reset: number;
}

const ALLOWED: RateLimitResult = { success: true, remaining: Number.MAX_SAFE_INTEGER, reset: 0 };

let redis: Redis | null | undefined;
const limiters = new Map<RateLimitName, Ratelimit>();

/** The Upstash client, or null when it is not configured (limiting is then off). */
function getRedis(): Redis | null {
  if (redis === undefined) {
    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;
    redis = url && token ? new Redis({ url, token }) : null;
  }
  return redis;
}

function getLimiter(name: RateLimitName): Ratelimit | null {
  const client = getRedis();
  if (!client) {
    return null;
  }

  let limiter = limiters.get(name);
  if (!limiter) {
    const { attempts, window } = RATE_LIMITS[name];
    limiter = new Ratelimit({
      redis: client,
      limiter: Ratelimit.slidingWindow(attempts, window),
      prefix: `devstash:ratelimit:${name}`,
    });
    limiters.set(name, limiter);
  }
  return limiter;
}

/** The caller's address: the first entry of x-forwarded-for (set by Vercel), else x-real-ip. */
export function getClientIp(requestHeaders: Headers): string {
  const forwarded = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || requestHeaders.get("x-real-ip")?.trim() || "unknown";
}

/** The address, plus the lowercase identifier (such as an email) when given. */
function rateLimitKey(ip: string, identifier?: string): string {
  return identifier ? `${ip}:${identifier.trim().toLowerCase()}` : ip;
}

/**
 * Counts one attempt for the key (the address, plus the lowercase identifier,
 * such as an email, when given). Fails open: when Upstash is not configured or
 * cannot be reached, the attempt is allowed.
 */
export async function checkRateLimit(
  name: RateLimitName,
  ip: string,
  identifier?: string,
): Promise<RateLimitResult> {
  const limiter = getLimiter(name);
  if (!limiter) {
    return ALLOWED;
  }

  try {
    const { success, remaining, reset } = await limiter.limit(rateLimitKey(ip, identifier));
    return { success, remaining, reset };
  } catch (error) {
    console.error("Rate limit check failed, allowing the request:", error);
    return ALLOWED;
  }
}

/** checkRateLimit for server actions, which read the address from the request headers. */
export async function checkActionRateLimit(
  name: RateLimitName,
  identifier?: string,
): Promise<RateLimitResult> {
  // Skips reading the headers when limiting is off, so it also works outside a request.
  if (!getLimiter(name)) {
    return ALLOWED;
  }
  return checkRateLimit(name, getClientIp(await headers()), identifier);
}

/**
 * Clears the counter for the key, for server actions. Used when an attempt turns
 * out not to be a failure (a correct sign-in), so only failed attempts add up.
 * Never throws: a failed reset only leaves the counter as it was.
 */
export async function resetActionRateLimit(
  name: RateLimitName,
  identifier?: string,
): Promise<void> {
  const limiter = getLimiter(name);
  if (!limiter) {
    return;
  }

  try {
    await limiter.resetUsedTokens(rateLimitKey(getClientIp(await headers()), identifier));
  } catch (error) {
    console.error("Resetting the rate limit failed:", error);
  }
}

/** Whole seconds until the window frees up, at least 1. */
export function retryAfterSeconds(reset: number, now = Date.now()): number {
  return Math.max(1, Math.ceil((reset - now) / 1000));
}

/** The message shown when an attempt is refused. */
export function rateLimitMessage(reset: number, now = Date.now()): string {
  const minutes = Math.max(1, Math.ceil(retryAfterSeconds(reset, now) / 60));
  return `Too many attempts. Please try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`;
}

/** The result a server action returns for a refused attempt; the form shows it as a toast. */
export function rateLimitedState(reset: number) {
  return { success: false as const, error: rateLimitMessage(reset), rateLimited: true as const };
}

/** The 429 response for an API route, with the Retry-After header. */
export function rateLimitResponse(reset: number): Response {
  return Response.json(
    rateLimitedState(reset),
    { status: 429, headers: { "Retry-After": String(retryAfterSeconds(reset)) } },
  );
}
