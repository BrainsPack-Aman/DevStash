# Auth Security Review

**Last audit date:** 2026-12-05
**Scope:** `src/auth.ts`, `src/auth.config.ts`, `src/proxy.ts`, `src/actions/{auth,email-verification,password-reset,profile}.ts`, `src/app/api/auth/{register,verify-email,session-ended}/route.ts`, `src/lib/{credentials,password,password-reset,email-verification,verification-token,account,account-deletion,rate-limit,auth-schemas,github-link,session-version,pending-verification,app-url,auth-redirect,register-account}.ts`, `src/lib/db/{users,verification-tokens}.ts`, `src/types/auth.ts`, `prisma/schema.prisma` (User, Account, Session, VerificationToken), `.env.example`, `.gitignore`, and an `auth()` coverage check of the other routes and pages.

## Summary

| Severity | Count |
|----------|-------|
| Critical | 0 |
| High     | 0 |
| Medium   | 1 |
| Low      | 0 |

The auth code is carefully built: bcrypt cost 12, hashed single-use tokens from a CSPRNG, server-side `auth()` checks with session-derived user ids, and a session-version mechanism that ends other sessions after a password change. The one confirmed issue is an account-enumeration leak in the register endpoint's JSON response, which the code otherwise tries hard to prevent.

## Findings

### [MEDIUM] Register endpoint reveals whether an email is already registered
- **Location:** `src/app/api/auth/register/route.ts:57` (compare with `:67` and `:90-92`)
- **Issue:** The comments say the answer is "the same whether or not the address was already registered". It is not. For an existing account that is not the same unverified account, line 57 returns `data.id` as an empty string (`id: ""`). For a newly created account, `startVerification` returns the real user id from `createPasswordUser` (line 67, `{ ...user }`). Both responses have status 201 and `success: true`, but the `id` field differs.
- **Impact / Attack scenario:** An attacker POSTs `/api/auth/register` with a target email and any valid name and password. `id === ""` means the email already has an account. A non-empty id means it did not, and the request has now created an unverified account for it. This works against any email, including at the 3 requests per hour per IP limit (`RATE_LIMITS.register`), and a distributed attacker can go faster. Registration is the one endpoint that the forgot-password and resend flows were deliberately made indistinguishable from, so this undermines that design.
- **Fix:** Do not return the user id, or return the same shape for both paths. The client only needs `success` and `verificationEmailSent`. For example, in `startVerification` use `data: { id: "", name: user.name, email: user.email, verificationEmailSent }`. Also update the `RegisteredUser` and `RegisterResponse` types in `src/types/auth.ts` if the id is dropped. Note that `verificationEmailSent` can also differ between paths when an email send fails. That is only a weak signal, but it is worth keeping identical in the common case.

## Passed Checks

- ✅ Passwords hashed with bcryptjs at cost 12 (`src/lib/password.ts:2`), compared with `compare` (`src/lib/credentials.ts:54`, `src/lib/account.ts:23`). Passwords of 72 bytes or more are rejected, so bcrypt truncation cannot happen (`src/lib/auth-schemas.ts:26`).
- ✅ Server-side Zod validation on every auth action and route: sign-in, register, forgot, reset, change and set password, and the deletion code (`src/lib/auth-schemas.ts`). The minimum password length is 8, enforced server-side.
- ✅ Credentials `authorize` (`src/lib/credentials.ts:39-65`) returns null on any failure. It runs a dummy bcrypt compare for unknown users and passwordless (GitHub-only) accounts, which avoids a timing difference. It throws the "email not verified" error only after the correct password, so only the password holder learns it. It also requires `emailVerified`.
- ✅ Login rate limit sits inside `authorize`, so it also covers a direct POST to `/api/auth/callback/credentials` (`src/lib/credentials.ts:45-49`). Limits also exist on register (`register/route.ts:71`), forgot password (`actions/password-reset.ts:22`), reset password (`:48`) and resend verification (`actions/email-verification.ts:32`).
- ✅ Tokens come from `randomBytes(32)` (256 bits) and are stored as SHA-256 hashes (`src/lib/verification-token.ts:10-22`).
- ✅ Verification: 24-hour expiry enforced at use time (`email-verification.ts:70`), token deleted after use, older tokens replaced inside a transaction with an advisory lock and a resend cooldown (`db/verification-tokens.ts:14-35`). The link is built from `APP_URL`, not the Host header (`src/lib/app-url.ts`). The verify route redirects without signing the user in, using relative locations.
- ✅ Password reset: 1-hour token with a `password-reset:` identifier prefix that is checked at lookup (`password-reset.ts:69,85`), so verification and deletion tokens cannot be used here. The token is bound to the email stored in its own record (`:93`), and the password is set, then the token deleted. Requesting a new link replaces the old one. The forgot-password response is identical for every valid address and the email is sent in `after()` (`actions/password-reset.ts:27-30`). The new password goes through the same schema and bcrypt cost as registration.
- ✅ Sessions end after a password change or reset: `sessionVersion` is incremented in `setUserPassword` (`db/users.ts:46`) and checked in the `jwt` callback (`src/lib/session-version.ts`). A deleted user's session is also ended.
- ✅ GitHub account linking: `allowDangerousEmailAccountLinking` is enabled (`auth.config.ts:21`), but `canSignInWithGitHub` refuses to link into a password account whose email is unverified (`github-link.ts`, `auth.ts:38-43`). That closes the pre-registration takeover. A reset or set-password also marks the email verified only for someone who controls the inbox.
- ✅ Pre-registration is handled: registering over an existing address never changes that account, and sends an "account exists" email instead (`register/route.ts:39-58`).
- ✅ Profile and settings actions all call `auth()` and use `session.user.id`, never client input (`actions/profile.ts:25,68,99,112`). There is no mass assignment, since only specific fields are written. Change password requires the current password and rejects reuse. Set password is atomic (`setUserPasswordIfNone`, `db/users.ts:60`).
- ✅ Account deletion needs an emailed 6-digit code from `randomInt` (`account-deletion.ts:28-30`). The code is hashed with the user id, lives 10 minutes, is single use, and a wrong guess burns it. Deletion is scoped to the session user.
- ✅ The register response and `jwt`/`session` callbacks return no password hash or tokens. `.env*` is git-ignored with `.env.example` allowed, and `.env.example` holds only empty placeholders. No hard-coded secrets were found in the audited files.
- ✅ The pending-verification cookie is HMAC-signed with a constant-time comparison (`pending-verification.ts:35-51`).

## Not Verified / Needs Manual Check

- Rate limiting fails open when `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are unset or Upstash is unreachable (`src/lib/rate-limit.ts:84-86,91-93`). This is documented in `.env.example`, so it is a configuration matter rather than a code bug. Confirm both variables are set in production.
- `getClientIp` trusts the first `x-forwarded-for` entry (`src/lib/rate-limit.ts:63-66`). That is safe on Vercel, which sets the header itself. If the app is self-hosted (`.env.example` mentions `AUTH_TRUST_HOST`) behind a proxy that does not overwrite the header, a client could vary the header to get a new login limit key per request. I could not confirm the production hosting setup from the code.
