# DevStash

The developer knowledge hub for  snippets, commands , prompts, notes, files, images, links and custom types.

## Context Files

Read the Following to get the full context of the project:
-@context/project-overview.md
-@context/coding-standards.md
-@context/ai-integration-plan.md
-@context/current-feature.md

## Project

DevStash is a Next.js (App Router) + React + TypeScript + Tailwind CSS v4 app. The Next.js app lives in the `devstash/` subdirectory (the parent folder is not the project root); run all commands from there.

## Demo accounts

Dev/demo only (created by `npm run db:seed`, never production):

| User | Email | Password |
| --- | --- | --- |
| Demo (free, sample collections and items) | `demo@devstash.io` | `12345678` |
| Demo Pro (isPro, no sample data) | `demo-pro@devstash.io` | `12345678` |

## Commands

```bash
npm run dev     # dev server at http://localhost:3000
npm run build   # production build
npm run start   # serve the production build
npm run lint    # ESLint (flat config in eslint.config.mjs)
npm test        # Vitest unit tests, one run
npm run test:watch   # Vitest, re-running on changes

npm run db:migrate   # prisma migrate dev: create + apply a migration (never use db push)
npm run db:status    # prisma migrate status
npm run db:seed      # prisma db seed: system item types + demo user (demo@devstash.io) with sample collections and items, and a Pro demo user (demo-pro@devstash.io, no sample data); both use password 12345678 (idempotent; dev/demo only, never production). Re-running overwrites edits made to the sample items; `npx tsx prisma/seed.ts --users-only` refreshes only the two accounts
npm run db:test      # read-only database check (connection, tables, migrations, row counts)
npm run db:deploy    # prisma migrate deploy (production)
npm run db:studio    # Prisma Studio
```

## Database

Prisma 7 + Neon PostgreSQL. Schema: `prisma/schema.prisma`; config (including the migration URL): `prisma.config.ts`; runtime client: `src/lib/prisma.ts` (uses the Neon driver adapter). The generated client lives in `src/generated/prisma/` (git-ignored; `npm install` regenerates it). Copy `.env.example` to `.env` and set `DATABASE_URL` (pooled) and optionally `DIRECT_URL` (non-pooled, used for migrations). `prisma.config.ts` uses `scripts/neon-relay.mjs`: for commands that connect (`migrate`, `db`, `studio`), if the system DNS can't resolve the Neon host (some routers filter `*.aws.neon.tech`), it resolves via public DNS and relays Prisma's connection through a loopback proxy that lives and dies with the command (plain `npx prisma ...` works too); on a healthy network it does nothing. A placeholder `DIRECT_URL` is ignored. Set `NEON_RELAY_DEBUG=1` to log relay activity (host names only). `migrate dev` takes about a minute on a remote database (it builds a shadow database); that is Prisma, not the relay. `src/lib/dns-fallback.ts` does the same for the app's runtime connection (override servers with `DNS_FALLBACK_SERVERS`). Install Prisma packages on the 7.x line only (`prisma@7`), since `latest` is currently a v8 release candidate.

Unit tests use Vitest (`vitest.config.mts`, Node environment) and sit next to the code as `src/**/*.test.ts`. They cover server actions and utilities, not components. Run `npm test` from PowerShell: Git Bash's lowercase drive path (`c:/...`) makes Vitest load two copies of itself and every file fails with "Vitest failed to find the runner".

## Neon MCP

Use these for every Neon MCP call in this project:

| Setting | Value |
| --- | --- |
| Project | `DevStash-db`, `project_id`: `empty-term-42447093` |
| Branch | development, `branch_id`: `br-solitary-leaf-bdn2ontc` |
| Database | `neondb` |

Production is branch `br-snowy-cake-bd8bl3y3` (endpoint `ep-cool-frost-bdexwjn0`). **Never touch it unless I explicitly say "production" in my request.**

- Always pass `project_id`, and pass `branch_id` to every tool that accepts it. Production is the default branch, so leaving `branch_id` out targets production.
- "Never touch" includes read-only queries, schema comparisons and connection strings.
- Permission to use production covers only the request where I give it. It does not carry over to later requests.
- Ask before any action that affects the whole project or could reach production, such as updating or deleting the project, changing the default branch, or restoring or deleting branches.
- For temporary migration or tuning branches, set development as the parent, and confirm the parent before completing, because completing applies the changes to it.
- Ask before destructive SQL or resetting the development branch.
- Make schema changes through Prisma migrations (`npm run db:migrate`), not MCP SQL.
- Do not use `.env.production` or run `npm run db:deploy` unless I explicitly say "production".
- If these IDs don't work, stop and ask. Never fall back to another project or branch. Use the branch ID, not its name (the name has a trailing space).

## Next.js version caveat

`next` is 16.x, which has breaking changes from older versions. Before writing Next.js code, read the relevant guide in `node_modules/next/dist/docs/` (see [AGENTS.md](AGENTS.md)) and heed deprecation notices rather than relying on prior knowledge.

## Structure

- `src/app/` is the App Router root:
  - `layout.tsx` (root layout, runs the theme script before first paint) and `page.tsx` (the animated home page).
  - `globals.css` (Tailwind import, design tokens, animations and the Classic theme) and `themes.css` (the named themes; Lime is the starting one).
  - `fonts.ts`: every font the themes use, loaded with `next/font`.
  - `(app)/`: a route group (no URL segment) for the signed-in app: `dashboard/`, `items/[type]/` and `profile/`. Its single `layout.tsx` renders `AppShell` (loads the signed-in user and the sidebar data), so the top bar and sidebar stay mounted when moving between these pages and only the main area changes; `loading.tsx` is the main-area skeleton shown meanwhile. Put new signed-in pages here, not in their own layout.
  - `(app)/dashboard/`: the `/dashboard` route; `page.tsx` renders the main area.
  - `(auth)/`: the `/sign-in`, `/register`, `/verify-email`, `/forgot-password` and `/reset-password` pages and their shared layout.
  - `(app)/items/[type]/`: the `/items/<slug>` list of one system item type (protected by the proxy); an unknown slug shows the 404 page.
  - `not-found.tsx`: the 404 page for every URL that matches no route.
  - `icon.svg` and `favicon.ico`: the browser tab icon in the Lime colors; once the page runs, `components/ThemeIcon.tsx` redraws it in the current theme's colors.
- `src/components/dashboard/` holds the dashboard UI (shell, top bar, logo, sidebar, cards, theme selector and light/dark toggle).
- `src/components/auth/` holds the sign-in and register forms and the "Did you know?" tip card under them (text in `src/lib/auth-tips.ts`); their sizes follow the window height through the `auth-page` variables in `globals.css`. `src/components/user/` holds the shared user avatar (picture or initials).
- `src/actions/auth.ts` holds the sign-in and sign-out server actions, and `src/actions/email-verification.ts` the resend action.
- Email verification: password accounts must open an emailed link before signing in. The flow is in `src/lib/email-verification.ts` (tokens in `db/verification-tokens.ts`, sending through Resend in `email.ts`), and the link opens `src/app/api/auth/verify-email/route.ts`. A cookie (`pending-verification.ts`) remembers who registered, so the waiting tab can resend and notice once the link was used (`watch-verification.ts`); the link's own tab goes straight to sign-in. It needs `RESEND_API_KEY`, optionally `EMAIL_FROM`, and `APP_URL` outside `npm run dev`.
- Forgot password: `/forgot-password` emails a reset link to any account with that email (the same answer for every address), and `/reset-password?token=` sets the new password. Logic in `src/lib/password-reset.ts` (actions in `src/actions/password-reset.ts`, email in `password-reset-email.ts`). Tokens reuse the `VerificationToken` table with a `password-reset:` identifier prefix, are hashed, work once and expire after 1 hour. GitHub-only accounts get a "set a password" email, and completing it adds a password and marks the email verified. The new password may not equal the current one.
- Profile: `/profile` (protected by the proxy) shows the signed-in user's info and usage stats; it shares the dashboard's shell through `components/dashboard/AppShell.tsx`. Account actions live on `/settings` (protected by the proxy, linked from the sidebar's user menu, `src/app/(app)/settings/page.tsx`): change password (only for accounts with a stored password) is in `src/lib/account.ts`; accounts without one (GitHub only) see Set password instead, which saves the first password only if none exists (`setPassword`, atomic in `db/users.ts`) and marks the email verified. Deleting an account needs a 6-digit code emailed to the account (`src/lib/account-deletion.ts`; stored hashed in `VerificationToken` with an `account-delete:` prefix, 10 minutes, once, a wrong guess uses it up). Actions in `src/actions/profile.ts`, UI in `src/components/profile/`.
- File and image uploads (Cloudinary): `src/lib/cloudinary.ts` is the only code that imports the SDK (upload, metadata lookup, delete, server-signed URLs, public ID helpers; needs `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET`, otherwise uploads answer "not available"). Assets are private (`type: "authenticated"`) under `devstash/images|files/<userId>/<uuid>`. `src/lib/file-types.ts` (allowed types and size limits: images 5 MB, files 10 MB; shared with the browser) and `src/lib/file-sniff.ts` (real-byte checks) validate files. `POST /api/upload` (session, rate limit, validation) stores a file and returns only its public ID and display metadata; `DELETE /api/upload` removes an upload no item uses. `createFileItem` (`src/actions/items.ts`) accepts only a public ID in the user's own folder and reads size, format and name back from Cloudinary. `GET /api/items/[id]/download` is the only way to reach a file: it finds it from the item's own row for the session user and streams it (`?inline=1` for an image or PDF, `?text=1` for a text excerpt, otherwise a download). `deleteItem` removes the Cloudinary asset first, then the item. The item model keeps `filePublicId`, `fileResourceType`, `fileFormat`, `fileMimeType` beside `fileName` and `fileSize`; `fileUrl` and `filePublicId` never go to the browser. UI: `FileUpload.tsx` (New item dialog), `FileAttachment.tsx` (drawer), `FileRow.tsx` (Files list rows), `FilePreviewSquare.tsx` and `FileTypeIcon.tsx` (cards).
- Per-user data: every list query in `src/lib/db/items.ts` and `collections.ts` takes the signed-in user's id (`requireUserId` in `src/lib/session-user.ts` for pages, the session in routes and actions). The dashboard no longer reads the demo user's data for everyone.
- Favorites: `/favorites` (protected by the proxy, star button in the top bar, `src/app/(app)/favorites/page.tsx`) lists the user's favorite items and collections in a compact monospace list (`components/dashboard/FavoriteRows.tsx`; an item opens the drawer, a collection goes to its page), newest `updatedAt` first, from `getFavoriteItems` and `getFavoriteCollections`. Favoriting works from the item drawer, the collection page and the collection card menu: `setItemFavorite` (`src/actions/items.ts`) and `setCollectionFavorite` (`src/actions/collections.ts`) set the flag for the session user (a value, not a flip, so repeats are harmless), through the `useFavoriteToggle` hook (`components/dashboard/useFavoriteToggle.ts`: optimistic star, rollback and toast, then `router.refresh()`). Saving bumps `updatedAt`, so a new favorite sorts first. The sidebar's Favorites section lists favorite items and collections together (`buildSidebarFavorites` in `src/lib/sidebar-favorites.ts`, newest first, top 5; an item opens the drawer, a collection its page; "View all favorites" goes to `/favorites`). `ItemDrawerProvider` is mounted once in `AppShell.tsx`, so the drawer opens from the sidebar and every page; pages must not wrap their own.
- DevStash Pro (Razorpay Standard Checkout): `/upgrade` (protected by the proxy; linked from Settings, the sidebar user menu and the New item dialog) sells one-time Pro, with prices and rules in `src/lib/plans.ts` (a monthly user may move to yearly; nothing else can be bought until the plan ends). `POST /api/create-order` sets the price on the server, `POST /api/verify-payment` checks the signature before granting Pro (once per `PaymentOrder`) and emails a welcome receipt (`src/lib/payment-email.ts`), and `GET /api/order-status/[order_id]` is read only. `src/lib/razorpay.ts` is the only code that imports the SDK. Check Pro with `isProActive` (`isPro` plus `proExpiresAt`; no date means it never expires), never `isPro` alone. Needs `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.
- `src/components/not-found/` holds the 404 page's cursor-following eyes.
- `src/components/home/` holds the home page, one component per section, with its motion (floating cards, scroll layers, reveal on scroll) and image slots (see `context/home-images.md`).
- `src/components/ui/` holds the shadcn/ui components.
- `src/lib/` holds shared code:
  - `db/`: database queries (`collections.ts`, `items.ts`).
  - `prisma.ts` and `dns-fallback.ts`: the runtime database client (see Database).
  - `theme.ts`: the theme list, and how the choice is saved and applied (light or dark follows the device until the user picks).
  - `item-type-icons.ts`, `item-type-colors.ts`, `sidebar-cookie.ts`, `format.ts`, `welcome-messages.ts`, `typewriter.ts`, `eye-tracking.ts`, `card-motion.ts`, `parallax.ts`, `reduced-motion.ts` and `logo-mark.ts`: small helpers.
  - `home-content.ts` and `home-images.ts`: the home page's text and picture slots.
- `src/types/` holds shared TypeScript types.
- `prisma/` holds the schema, migrations and seed script; `scripts/` holds the database helper scripts.
- `context/` holds the project docs and feature specs.
