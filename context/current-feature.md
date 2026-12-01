# Current Feature: Auth Setup - NextAuth + GitHub Provider

Set up NextAuth v5 with the Prisma adapter and GitHub OAuth, using NextAuth's default pages for testing. Spec: `context/features/auth-phase-1-spec.md`.

## Status

<!-- Not started | In Progress | Completed -->

In Progress

## Goals

<!-- Goals and Requirements -->

- Install NextAuth v5 (`next-auth@beta`) and `@auth/prisma-adapter`
- Use the split auth config pattern for edge compatibility:
  - `src/auth.config.ts`: edge-compatible config (providers only, no adapter)
  - `src/auth.ts`: full config with the Prisma adapter and JWT strategy
- Add the GitHub OAuth provider
- Add `src/app/api/auth/[...nextauth]/route.ts`, exporting the handlers from `auth.ts`
- Protect `/dashboard/*` routes with the Next.js 16 proxy (`src/proxy.ts`)
- Redirect unauthenticated users to sign-in
- Add `src/types/next-auth.d.ts` to extend the Session type with `user.id`

## Notes

<!-- Any extra notes -->

- Use Context7 to verify the newest config and conventions.
- Use `next-auth@beta` (`@latest` installs v4).
- The proxy file must be at `src/proxy.ts` (same level as `app/`).
- Use a named export, `export const proxy = auth(...)`, not a default export.
- Use `session: { strategy: 'jwt' }` with the split config pattern.
- Don't set a custom `pages.signIn`; use NextAuth's default page.
- Environment variables: `AUTH_SECRET`, `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET`.
- Testing:
  1. Go to `/dashboard`: it should redirect to sign-in.
  2. Click "Sign in with GitHub".
  3. Verify the redirect back to `/dashboard` after signing in.
- References:
  - Edge compatibility: https://authjs.dev/getting-started/installation#edge-compatibility
  - Prisma adapter: https://authjs.dev/getting-started/adapters/prisma

## History

<!-- Keep this updated . Earliest to the latest  -->

- **Initial Next.js setup:** Scaffolded the Next.js 16 (App Router) project in `devstash/` with React 19, TypeScript, Tailwind CSS v4 and ESLint (flat config). Includes the default `src/app` layout, page and global styles.
- **Mock data:** Added `src/lib/mock-data.ts` as the single source of truth for the dashboard UI (user, item types, collections and items) until the database is implemented.
- **Dashboard UI Phase 1:** Initialised shadcn/ui (button and input components), added the `/dashboard` route with a layout, enabled dark mode by default, and built a display-only top bar with the DS logo and app name, a centered search bar, and New collection and New item buttons. Sidebar and Main are placeholder `h2` headings.
- **Dashboard UI Phase 2:** Built the dashboard sidebar from the mock data: a collapsible sidebar with item types linking to `/items/TYPE`, favorite collections, most recent collections, and a user avatar area at the bottom. Added a drawer icon to open/close the sidebar, and the sidebar is always a drawer on mobile view.
- **Dashboard UI Phase 3:** Built the dashboard main area from the mock data: four stats cards (items, collections, favorite items, favorite collections), recent collections, pinned items and the 10 most recent items. Added more sample items to the mock data so the lists have enough content.
- **Prisma + Neon PostgreSQL setup:** Set up Prisma 7 with a serverless Neon PostgreSQL database. Added the schema from the project data models, including the NextAuth models (Account, Session, VerificationToken), indexes and cascade deletes. Created the initial migration and applied it to the development database, and added an idempotent seed for the system item types. Schema changes always go through migrations, never `db push`. The dashboard still reads from the mock data.
- **Seed data:** Extended `prisma/seed.ts` to populate the database with sample data for development and demos: a demo user (`demo@devstash.io`, password hashed with bcryptjs at 12 rounds), the 7 system item types, and 5 collections (React Patterns, AI Workflows, DevOps, Terminal Commands, Design Resources) holding 18 snippets, prompts, commands and links. The seed is idempotent and safe to re-run, and is for development and demos only, never production.
- **Dashboard collections:** Replaced the mock collection data in the dashboard main area with real data from Neon via Prisma. Added `src/lib/db/collections.ts` (recent collections and collection stats), fetched in server components inside Suspense. Collection cards show a left accent border in the color of the most-used item type, small icons for every type in the collection, and an updated item count. Added staggered entrance and hover animations to the collection, item and stats cards and the dashboard sections, all respecting reduced motion. Items, pinned items and the sidebar still read from the mock data.
- **Dashboard items:** Replaced the mock pinned and recent items in the dashboard main area with real data from Neon via Prisma. Added `src/lib/db/items.ts` (pinned items, 10 most recent items and item stats), fetched in async server components inside Suspense with skeleton fallbacks. Item cards take their icon, type tag and a left accent border from the item type, and the pinned section renders nothing when there are no pinned items. All four stats cards now come from the database, and the unused `src/lib/dashboard-data.ts` was removed. The sidebar still reads from the mock data.
- **Stats and sidebar:** The sidebar now reads from the database. Added `getSystemItemTypes` (`src/lib/db/items.ts`, the 7 system item types with the demo user's item counts, each linking to `/items/[slug]`) and `getAllCollections` (`src/lib/db/collections.ts`, sharing the loader with `getRecentCollections`). The dashboard layout fetches both and passes them through the shell to the sidebar. Favorite collections keep the star, and recent collections show a folder outlined in the color of their most-used item type. Added "View all collections" under the lists, and in the collapsed sidebar each popover ends with its own link ("View all favorites" or "View all collections"). The main-area stats were already database-backed. The sidebar user block and the welcome name still use the mock user.
- **Sidebar Pro badge:** The Files and Images types in the sidebar now show a subtle "PRO" badge (shadcn/ui `Badge`, added in `src/components/ui/badge.tsx`), in the desktop sidebar and the mobile drawer; the collapsed sidebar shows icons only. It is display only, with no gating. The sidebar's scrollbar is now hidden (`no-scrollbar`) and the list still scrolls.
- **Theme selector:** A palette button in the top bar opens a "Theme" menu with Default, Vercel, Claude, Dracula, Nord, Monokai, GitHub and Midnight. Every theme has its own light and dark mode, switched by the sun/moon button; a theme opens in its signature mode (Claude and GitHub light, the others dark) and remembers the last one used. Themes are CSS token blocks (`src/app/themes.css`; Default stays in `globals.css`) registered in `src/lib/theme.ts`. The choice is stored in localStorage (`color-theme`, plus a mode per theme) and applied by the inline script before paint. Hardcoded stat, favorite and overlay colors became tokens, item type colors have their lightness limited per theme (`text-item` utility), scrollbars are themed, and screens under 360px show only the "DS" logo. Open follow-ups: the sun/moon icon can flicker on load in light mode, the keyboard highlight in the theme menu is faint, and Default keeps some low-contrast colors.
- **Theme typography and Discord theme:** Switching themes now changes fonts and shape as well as colors. Each theme sets its heading, body and code fonts, corner radius and heading weight and letter spacing as CSS tokens (`--app-font-*`, `--heading-*`, `--radius`), and headings use the new `heading` utility or `font-heading`. Fonts are loaded with `next/font` in `src/app/fonts.ts` (free look-alikes for proprietary app fonts; GitHub uses the system fonts), and only Geist is preloaded. Added the Discord theme (light and dark, opens dark) with a blurple accent and its own top bar and sidebar surfaces (`--header-surface`, `--sidebar-surface`). Code previews now really use Geist Mono on the default theme, and the dashboard card grids no longer scroll sideways on phones. Open follow-ups: Geist is still preloaded on other themes, and in Discord light mode the mobile drawer is white while the desktop sidebar is light gray.
- **Typing welcome heading:** The dashboard heading now types, holds and erases a rotating list of messages: the welcome, fixed phrases, and the item and collection counts from the database (left out when zero). It is built from `src/components/dashboard/TypingHeading.tsx`, with the message list in `src/lib/welcome-messages.ts` and the typing steps in `src/lib/typewriter.ts`, both unit tested. Reduced motion shows the static welcome, screen readers hear only the welcome, and the heading reserves the height of the longest message so the page does not jump. The heading and stats cards share one cached count query. Open follow-up: on phones the reserved second line leaves a gap under short messages.
- **Not found page:** Every unmatched URL (including `/items/*` and `/collections/*`, which have no page yet) now shows a themed 404 page (`src/app/not-found.tsx`) with the logo, theme picker and light/dark button, two big eyes, and a "Please Take Me Home" button to the dashboard. The pupils follow the cursor, taps and finger drags (`src/components/not-found/CursorEyes.tsx`, with the math unit tested in `src/lib/eye-tracking.ts`), without easing under reduced motion. Pupils take the theme accent through `--eye-pupil`, kept near black on Default dark and Vercel dark. The logo moved to `src/components/dashboard/Logo.tsx`, shared with the top bar. Open follow-ups: pupils look soft against the white eyeballs in Monokai dark and Nord dark, and a 568x320 screen still scrolls by a few pixels.
- **Home page redesign and Lime theme:** `/` is now an animated landing page (`src/components/home/`, text in `src/lib/home-content.ts`): a sticky header, a hero with a typed headline and floating item cards that dodge the cursor and fly into the image on the way to the dashboard, a scrolling ribbon, four image and text blocks, item type cards, expandable steps, a closing banner and a footer with a full-width DevStash wordmark. Anything not built is labelled "Coming soon". Pictures go in `public/home/` (see `context/home-images.md`); placeholders show until they are added. Added the **Lime** theme, now the starting theme, and renamed Default to **Classic**. Every theme follows the device's light or dark setting until the user picks a mode, and cards and main buttons have a chunky outlined style in every theme. Space Grotesk is now the preloaded font. Open follow-ups: the typing headline leaves a gap under short lines on phones, and Classic's dashboard type labels have low contrast.
- **Logo and themed tab icon:** The shared logo (`src/components/dashboard/Logo.tsx`) is now code brackets dropping into a stash box, beside the DevStash name, replacing the "DS" square in the home page header and footer, the dashboard and the 404 page. The tile takes the theme's accent (lime on Lime). The browser tab icon is the same mark (`src/app/icon.svg` and `favicon.ico`), and `src/components/ThemeIcon.tsx` redraws it in the current theme and mode, with the shapes shared through `src/lib/logo-mark.ts`. Open follow-ups: the tab icon shows lime until the page runs, and it has not been tried in Firefox or Safari.
- **Home page mockups:** Filled the six home page picture slots with SVG mockups of the planned screens (`public/home/`): dashboard, snippets and commands, a prompt with AI actions, collections, four themes, and search. They follow the current theme's colors, fonts and corner radius: `ImageSlot` places an SVG marked `data-themed` inline (checked by `isThemedSvg` in `src/lib/home-images.ts`, unit tested), while other image files still load as images. `themes.svg` keeps the colors of the themes it shows. Open follow-ups: replace the mockups with real screenshots as pages are built, and the mockup code colors are pale in Classic light.
