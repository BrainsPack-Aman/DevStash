# DevStash

DevStash is a hub for developer knowledge: snippets, prompts, commands, notes, files, images and links, organized into collections. It is built with [Next.js](https://nextjs.org) (App Router), React, TypeScript, Tailwind CSS and Prisma on [Neon](https://neon.tech) PostgreSQL.

It is in active development. Signed-in users get their own dashboard, items and collections:

- **Items:** create, edit and delete snippets, prompts, commands, notes and links, and upload files and images (stored privately on Cloudinary). Items open in a right-hand drawer with a Monaco code editor and a Markdown editor. Smart fill suggests a type, title, description and tags when you paste text or a link (built-in rules, plus Groq AI for a user's first few items).
- **Collections:** create, edit and delete collections, add and remove items from either side, and browse them at `/collections`.
- **Favorites:** star items and collections from the drawer, the collection page or the card menu. The sidebar lists favorites together (newest first), and `/favorites` shows them all.
- **Accounts:** GitHub or email and password sign-in, email verification, forgot and change password, profile and settings pages, and account deletion. Auth endpoints are rate limited with Upstash when it is configured.
- **Look:** selectable color themes (Lime by default) whose light or dark mode follows the device until you choose, and an animated landing page at `/`.

Not built yet: search, pinning, and Pro billing.

## Tech Stack

- [Next.js](https://nextjs.org) 16 (App Router)
- [React](https://react.dev) 19
- [TypeScript](https://www.typescriptlang.org) 5
- [Tailwind CSS](https://tailwindcss.com) 4 and [shadcn/ui](https://ui.shadcn.com)
- [Prisma](https://www.prisma.io) 7 with [Neon](https://neon.tech) PostgreSQL
- [Auth.js](https://authjs.dev) v5 (GitHub and credentials), [Resend](https://resend.com) for email
- [Cloudinary](https://cloudinary.com) for file storage, [Groq](https://groq.com) for AI fill, [Upstash](https://upstash.com) for rate limiting
- [Monaco](https://microsoft.github.io/monaco-editor/) and `react-markdown` for the editors
- [ESLint](https://eslint.org) 9 with `eslint-config-next`
- [Vitest](https://vitest.dev) 4 for unit tests

## Prerequisites

- [Node.js](https://nodejs.org) 20.19 or later (or 22.12+, or 24+)
- npm (bundled with Node.js)
- A [Neon](https://neon.tech) PostgreSQL database for development

## Getting Started

```bash
# clone the repository
git clone https://github.com/BrainsPack-Aman/DevStash.git
cd DevStash

# install dependencies (also generates the Prisma client)
npm install

# create your env file, then set DATABASE_URL in it
cp .env.example .env

# create the tables and load the sample data
npm run db:migrate
npm run db:seed

# start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser and sign in; the seed creates `demo@devstash.io` (see below). The page hot-reloads as you edit files.

### Environment variables

| Variable                                   | Required | Description                                                                          |
| ------------------------------------------ | -------- | ------------------------------------------------------------------------------------ |
| `DATABASE_URL`                             | Yes      | Pooled Neon connection string (host contains `-pooler`)                              |
| `DIRECT_URL`                               | No       | Non-pooled string for migrations; derived from `DATABASE_URL` when unset             |
| `AUTH_SECRET`                              | Yes      | Signs the session cookie (`npx auth secret`)                                         |
| `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET`     | No       | GitHub OAuth app; without them GitHub sign-in does not work                          |
| `RESEND_API_KEY`, `EMAIL_FROM`             | No       | Verification, reset and deletion emails; the default sender only reaches your own address |
| `APP_URL`                                  | Prod     | Public address used in email links (needed with `npm run start` and in production)   |
| `AUTH_TRUST_HOST`                          | No       | Set to `true` for `npm run start` or self-hosting                                    |
| `UPSTASH_REDIS_REST_URL`, `..._TOKEN`      | No       | Rate limiting; off when unset                                                        |
| `GROQ_API_KEY`, `GROQ_MODEL`               | No       | AI fill in the New item form; the built-in rules are used without a key              |
| `CLOUDINARY_CLOUD_NAME`, `_API_KEY`, `_API_SECRET` | No | File and image uploads; they answer "not available" without them            |

See `.env.example` for details.

The seed creates `demo@devstash.io` and a Pro user `demo-pro@devstash.io` (password `12345678`). Use them for development and demos only, never in production.

## Scripts

| Command              | Description                                           |
| -------------------- | ----------------------------------------------------- |
| `npm run dev`        | Start the development server                          |
| `npm run build`      | Create an optimized production build                  |
| `npm run start`      | Serve the production build                            |
| `npm run lint`       | Run ESLint                                            |
| `npm test`           | Run the unit tests once                               |
| `npm run test:watch` | Re-run the unit tests on changes                      |
| `npm run db:migrate` | Create and apply a migration (never use `db push`)    |
| `npm run db:status`  | Show the migration status                             |
| `npm run db:seed`    | Load the system item types and demo data              |
| `npm run db:test`    | Check the connection, tables, migrations and rows     |
| `npm run db:deploy`  | Apply pending migrations (production)                 |
| `npm run db:studio`  | Open Prisma Studio                                    |

## Project Structure

```
context/          # Project docs, feature specs and current-feature.md
docs/             # Architecture notes and audit results
prisma/           # Schema, migrations and seed
scripts/          # Database helper scripts
src/
├── actions/      # Server actions (items, collections, auth, profile)
├── app/          # Routes: (app) dashboard pages, (auth) pages, api, home
├── components/   # Home, dashboard, profile, 404 and shadcn/ui components
├── lib/          # Database queries (lib/db), AI, themes and helpers
└── types/        # Shared TypeScript types
```

## Notes

This project uses a recent Next.js version with breaking changes from older releases. Consult the bundled docs in `node_modules/next/dist/docs/` before writing Next.js code.
