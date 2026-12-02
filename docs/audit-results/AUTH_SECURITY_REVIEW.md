# Auth Security Review

**Last audit date:** 2026-12-02
**Scope:** `src/auth.ts`, `src/auth.config.ts`, `src/proxy.ts`, `src/lib/credentials.ts`, `src/lib/auth-schemas.ts`, `src/lib/password.ts`, `src/lib/verification-token.ts`, `src/lib/email-verification.ts`, `src/lib/password-reset.ts`, `src/lib/account.ts`, `src/lib/account-deletion.ts`, `src/lib/pending-verification.ts`, `src/lib/app-url.ts`, `src/lib/auth-redirect.ts`, `src/lib/db/users.ts`, `src/lib/db/verification-tokens.ts`, `src/lib/db/profile.ts`, `src/app/api/auth/register/route.ts`, `src/app/api/auth/verify-email/route.ts`, `src/actions/{auth,profile,password-reset,email-verification}.ts`, `src/app/profile/page.tsx`, `prisma/schema.prisma`, `.env.example`, `.gitignore`

## Summary

| Severity | Count |
|----------|-------|
| Critical | 0 |
| High     | 1 |
| Medium   | 1 |
| Low      | 1 |

The auth implementation is solid: bcrypt cost 12, CSPRNG hashed single-use tokens with enforced expiry, identifier prefixes that separate token types, session-derived user IDs on every profile action, and a trusted base URL for emailed links. The main gap is that there is no rate limiting or lockout anywhere, so password guessing is limited only by bcrypt's cost. Account enumeration is also possible through registration.

## Findings

### [HIGH] No rate limiting or lockout on password-guessing paths
- **Location:** `src/lib/credentials.ts:18-33` (login `authorize`), `src/app/api/auth/register/route.ts:43` (password compare for an existing unverified account), `src/actions/profile.ts:35` and `src/lib/account.ts:22` (current-password check)
- **Issue:** A search of `src` and `package.json` found no rate limiter, throttle or lockout. `src/proxy.ts` only matches `/dashboard` and `/profile`. No failed-attempt counter exists in the Prisma schema. The only throttle in the code is the 60-second email resend cooldown, which does not cover password checks.
- **Impact / Attack scenario:** An attacker can send unlimited password guesses for a known email to the sign-in action or the NextAuth credentials callback. bcrypt cost 12 only slows each guess. `POST /api/auth/register` is a second oracle for accounts that are registered but unverified. It returns 200 on a matching password and 409 on a mismatch (`register/route.ts:43-48`), and it works without a session. Unlimited unauthenticated bcrypt hashing on register and login is also a cheap CPU-exhaustion vector.
- **Fix:** Add a limiter keyed by IP and by normalized email, for example Upstash Ratelimit or a Postgres counter table. Apply it in `verifyCredentials` before `compare`, in the register route, and in the `changePassword` action. Example:
  ```ts
  const { success } = await loginLimiter.limit(`login:${parsed.data.email}:${ip}`);
  if (!success) return null;
  ```
  Consider a temporary lockout after about 10 failures per account.

### [MEDIUM] Account enumeration via registration and the pending-email cookie
- **Location:** `src/app/api/auth/register/route.ts:10,41,44,74`; `src/lib/pending-verification.ts:23-27` with `src/actions/email-verification.ts:12-19`
- **Issue:** Registering an existing email returns a distinct `409 "An account with this email already exists."`. For an unverified password account it returns a different message (`EMAIL_UNVERIFIED`). Separately, `getPendingEmail` trusts the unsigned `devstash-pending-email` cookie. `checkPendingVerification` then returns `true` or `false` according to whether that address has a verified account. An attacker can set the cookie to any value in their own browser (HttpOnly does not stop the cookie's owner) and call the action.
- **Impact / Attack scenario:** An attacker can check which email addresses have DevStash accounts, and whether they are verified. With no rate limit, they can do this in bulk to build target lists for credential stuffing or phishing. The forgot-password and resend flows are already uniform, so this is the remaining leak.
- **Fix:** The standard approach is to return the same response for new and existing emails. Create the account or send an "already registered" email out of band, and show "Check your email". If the explicit 409 is kept as a UX choice, rate-limit it (see the High finding). For the cookie, store a signed or opaque value, for example an HMAC of the email or a server-side pending record id, instead of the raw email, so `checkPendingVerification` can only be asked about an address this browser registered.

### [LOW] Login timing reveals whether an email has a password account
- **Location:** `src/lib/credentials.ts:24-26`
- **Issue:** When the user does not exist or has no `hashedPassword`, the function returns before any bcrypt work. When the user exists, it runs a cost-12 `compare` (roughly 100 ms or more).
- **Impact / Attack scenario:** The response time tells an attacker which emails belong to password accounts. This overlaps with the registration enumeration above, so its marginal impact is small.
- **Fix:** Compare against a constant dummy hash when no user or hash is found:
  ```ts
  const DUMMY = "$2b$12$...precomputed bcrypt hash...";
  const ok = await compare(parsed.data.password, user?.hashedPassword ?? DUMMY);
  if (!user?.hashedPassword || !ok) return null;
  ```

## Passed Checks

- ✅ Passwords hashed with bcryptjs at cost 12 (`src/lib/password.ts:2`). Hashing is done server-side in `register/route.ts:72`, `password-reset.ts:104` and `account.ts:29`, and checked with `compare` (`credentials.ts:25`).
- ✅ The same server-side Zod validation (min 8 characters, max 72 bytes via `truncates`) is shared by register, reset and change password (`auth-schemas.ts:22-26`). The email is trimmed, lowercased and length-limited.
- ✅ `authorize` returns null for OAuth-only users (no `hashedPassword`). It blocks unverified emails (`credentials.ts:28`), and the "unverified" error is only revealed after a correct password.
- ✅ No `allowDangerousEmailAccountLinking` in `auth.ts` or `auth.config.ts`, so GitHub sign-in cannot take over a password account.
- ✅ Verification and reset tokens use `randomBytes(32)`, which is 256 bits (`verification-token.ts:16`). Only the SHA-256 hash is stored.
- ✅ Expiry is set and enforced at use time in both flows (`email-verification.ts:70`, `password-reset.ts:71,87`). Tokens are deleted after use.
- ✅ Issuing a new token replaces the old ones inside a transaction guarded by an advisory lock, with a 60-second cooldown (`db/verification-tokens.ts:14-35`).
- ✅ Reset tokens use the `password-reset:` identifier prefix, so a verification token cannot be used to reset a password (`password-reset.ts:68,84`). Reset tokens last 1 hour.
- ✅ Forgot-password and resend-verification return the same response for every valid address, and sending happens in `after()` to avoid timing differences (`actions/password-reset.ts:23-24`, `actions/email-verification.ts:33-34`).
- ✅ Emailed links are built from `APP_URL`, not the Host header, and production throws if it is unset (`app-url.ts:7-16`). The verify-email route redirects to relative paths only.
- ✅ The NextAuth redirect callback only allows same-origin URLs (`auth-redirect.ts:7-20`).
- ✅ Every profile server action calls `auth()` and takes the user ID from the session only (`actions/profile.ts:19,55,68`). No mass-assignment path exists: the profile only exposes change password and delete account, and `getProfile` returns `hasPassword` as a boolean, not the hash.
- ✅ Change password requires the current password and rejects reuse (`account.ts:22-27`). OAuth-only users are routed to Forgot password.
- ✅ Account deletion needs a CSPRNG 6-digit code (`randomInt`) emailed to the account. The code is hashed with the user ID, lasts 10 minutes, is single-use and is burned by a wrong guess (`account-deletion.ts:73-91`). Deletion targets only the session user (`db/users.ts:58-60`), and the cascade relations in the schema remove related data.
- ✅ The proxy protects `/dashboard` and `/profile`, and the profile page and actions re-check the session server-side.
- ✅ No secrets are in source. `.env.example` contains empty placeholders, and `.gitignore` excludes `.env*` except the example.
- ✅ JWT session callback only copies `token.sub` into `session.user.id` (`auth.ts:25-30`). No hash or token is exposed.
