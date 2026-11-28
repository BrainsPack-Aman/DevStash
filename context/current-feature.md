# Current Feature: Home Redesign and Lime Theme

<!-- feature name and short description -->

Rebuild the home page with the section rhythm of discord.com and a lime, near-black and off-white style with chunky cards (from the user's screenshot, `D:\Temp\claude\19922b445123c987\f4f2abcb-75e3-494c-83b1-76a2df28a4fc\images\2.png`), and add that style to the app as a theme. Replaces the "Animated Home" goals and continues its uncommitted work.

## Status

<!-- Not started | In Progress | Completed -->

In Progress

## Goals

<!-- Goals and Requirements -->

Themes (whole app):

- A new **Lime** theme with the Space Grotesk font and large corners: light is off-white with near-black buttons and lime blocks, dark is near-black with lime accents
- Lime is the starting theme; "Default" is renamed **Classic** and stays in the picker (visitors who never picked a theme, or picked Default before, see Lime)
- Every theme follows the device's light/dark setting, including live changes, until the toggle is used; this replaces each theme's own starting mode, with no flash on load
- Chunky style in every theme, in that theme's colors: outlined cards and main buttons with a thicker bottom edge, on the home page, dashboard and 404

Home page, top to bottom:

1. Header: logo, section links (hidden on phones), theme picker, toggle, **Open my stash**; turns solid on scroll
2. Hero: large uppercase typing headline (the four current lines), short text and button; the user's hero image on the right with floating item cards, spinning stars and orbit rings; cards still dodge the cursor and fly into the image on click
3. Ribbon of item types scrolling sideways, pausing on hover
4. Four alternating image/text blocks: snippets and commands, prompts and AI, collections, themes
5. Item type cards in alternating lime, dark and light; **no PRO tags**
6. How it works: expandable steps (save, organize, find, reuse)
7. Closing banner: big headline, button, closing image
8. Footer: logo and links to real pages and sections only, ending in a giant full-width **DevStash** wordmark on a fade into the theme's accent (from the user's second screenshot)

Quality:

- Anything not built is labelled **Coming soon**: adding items, creating collections, pinning, search, AI, uploads, export
- Lively motion: sections slide in on scroll, layers move at different speeds, scrolling ribbon, spinning and twinkling stars, bobbing hero image, cards lift on hover
- Reduced motion turns all of it off; content stays visible without JavaScript
- Images come from `public/home/` (`hero`, `snippets`, `prompts`, `collections`, `themes`, `closing`; PNG, WebP or SVG), with a themed placeholder showing the name until a file exists; the slot list and sizes are saved in `context/home-images.md`
- Clicking the main button still opens `/dashboard` in under 1 second; modified clicks and no-JavaScript visits follow the link; Back shows the page reset
- `/` stays static with no database queries
- Only layout ideas are borrowed: no Discord or Positivus artwork, text, logos or fonts
- Lint, tests and build pass

## Notes

<!-- Any extra notes -->

- Branch: `feature/animated-home` (existing, uncommitted)
- Themes: `src/lib/theme.ts` with a new `theme.test.ts` (starting theme, system mode, stored choices), `themes.css` (Lime, highlight and edge colors), `globals.css` (`chunky` utility, animations), `layout.tsx`
- Chunky style: `components/ui/button.tsx`, `CollectionCard`, `ItemCard`, `StatsCards`
- Home: `components/home/` split by section, plus `Reveal`, a scroll-layer hook and a `next/image` slot component; replace `FeatureSection.tsx`; text in `home-content.ts`
- Image sizes: hero 1200x1000, blocks 1000x750, closing 1600x700; transparent backgrounds work best, and images don't recolor with the theme
- Docs: `README.md`, `CLAUDE.md`, `context/project-overview.md` (theme list and starting mode)
- Reuse `TypingHeading`, `useCardMotion`, `card-motion.ts`, `FloatingCard`, `ItemTypeIcon`, `itemColorVar`, `reduced-motion.ts`, `Logo`, `ThemeSelector`, `ThemeToggle`; no new dependencies; counts and item types come from code
- Discord layout reference: hero with text left and art right, alternating media/text rows, a marquee ribbon, a large closing headline, a header that turns solid on scroll, scroll parallax and twinkling stars
- Read the images and fonts guides in `node_modules/next/dist/docs/` before writing code
- Browser check: all themes in light and dark on `/`, `/dashboard` and the 404, text contrast, system light/dark with and without a saved choice, animations, click flight, Back, reduced motion, no JavaScript, with and without images, 1280, 768, 375, 340px and a short screen, no console errors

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
