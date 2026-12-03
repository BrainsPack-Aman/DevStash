# Item CRUD Architecture

One CRUD system for all 7 item types: snippet, prompt, note, command, link, file, image.

> **Status:** this is a design. Today only reads exist (`src/lib/db/items.ts`), and the `/items/[type]` route does not exist yet. The sidebar already links to `/items/<slug>`, so those links currently 404.
>
> **Sources:** `docs/content-types.md` and `src/lib/constants.tsx` (named in the research prompt) do not exist. This doc uses [item-types.md](./item-types.md) and `src/lib/item-type-icons.ts` / `item-type-colors.ts` instead.

## The idea in four rules

| # | Rule | Where |
| --- | --- | --- |
| 1 | All mutations (create, update, delete) live in **one actions file** | `src/actions/items.ts` |
| 2 | All reads live in `lib/db` and are **called directly from server components** | `src/lib/db/items.ts` |
| 3 | **One dynamic route** serves every type | `/items/[type]` |
| 4 | **Type-specific logic lives in components**, never in actions | `src/components/items/` |

Rule 4 works because actions branch on the item's **content kind** (`TEXT`, `URL`, `FILE`), not on the type name. Four types share `TEXT`, one is `URL`, two are `FILE`.

## File structure

```
src/
├── actions/
│   └── items.ts              createItem, updateItem, deleteItem, toggleFavorite, togglePinned
├── lib/
│   ├── db/items.ts           reads (exist) + getItemsByType, getItemById, write helpers
│   └── item-schemas.ts       Zod schemas, one per content kind
├── types/
│   └── items.ts              form state and item detail types
├── app/
│   └── items/[type]/page.tsx the list page for one type
└── components/items/
    ├── ItemList.tsx          grid of cards for a type
    ├── ItemDrawer.tsx        side drawer: view, edit, create
    ├── ItemForm.tsx          the shared form
    ├── ItemFields.tsx        fields that change by content kind
    ├── ItemContent.tsx       read-only body that changes by type
    └── DeleteItemDialog.tsx  delete confirmation
```

Already in the project and reused: `dashboard/ItemCard.tsx`, `dashboard/ItemTypeIcon.tsx`, `ui/sheet.tsx` (drawer), `ui/alert-dialog.tsx`, `ui/sonner.tsx` (toasts), `lib/form-errors.ts`.

## Reading data

Server components call these directly. No API routes.

| Function | Purpose | Status |
| --- | --- | --- |
| `getPinnedItems`, `getRecentItems`, `getItemStats`, `getSystemItemTypes` | dashboard and sidebar | exists |
| `getItemsByType(userId, slug)` | the list on `/items/[type]` | new |
| `getItemById(userId, id)` | full item for the drawer | new |

Every query must:
- **Filter by the signed-in user.** Today the queries are hard-coded to `demo@devstash.io`. Replace that with a `userId` taken from `auth()`.
- **Select only needed fields.** The current select leaves out `fileUrl`, `fileName` and `fileSize`; the detail query must add them.
- **Return plain data** (dates as ISO strings).

## Changing data

`src/actions/items.ts` is one `"use server"` file, built like `actions/profile.ts`.

| Action | Does |
| --- | --- |
| `createItem` | resolves the type by slug, sets `contentType` from it, inserts |
| `updateItem` | updates by `{ id, userId }`; the type cannot change |
| `deleteItem` | deletes by `{ id, userId }`; tag and collection links cascade |
| `toggleFavorite`, `togglePinned` | flips one flag |

**Every action follows the same steps:**
1. Get the user from `auth()` (never from the form). No user: return "session expired".
2. Validate with the schema for the item's content kind. Failure: return field errors.
3. Check plan limits.
4. Call the `lib/db` write helper in a try/catch. Failure: log, return a generic message.
5. Revalidate the list and the dashboard.
6. Return `{ success: true, item }`.

On step 5: the project uses `cacheComponents: true`. Read `node_modules/next/dist/docs/01-app/01-getting-started/09-revalidating.md` to choose between `revalidatePath` and `updateTag`.

### Validation (`src/lib/item-schemas.ts`)

| Content kind | Types | Required | Optional |
| --- | --- | --- | --- |
| `TEXT` | snippet, prompt, note, command | `title`, `content` | `description`, `language` |
| `URL` | link | `title`, `url` (http or https) | `description` |
| `FILE` | file, image | `title`, `fileUrl`, `fileName`, `fileSize` | `description` |

All kinds: `title` is trimmed, 1 to 200 characters. Tags are trimmed, lowercased and de-duplicated.

Keep the slug-to-content-kind mapping in one place, so no action contains `if (slug === "snippets")`.

### Limits and security

| Rule | Enforced in |
| --- | --- |
| Free accounts: 50 items in total, Pro unlimited | `createItem` (count the user's items) |
| File and Image are Pro only | `createItem` (the sidebar `PRO` badge is not enough) |
| Rate limit on mutations | add an `itemMutation` entry to `lib/rate-limit.ts` |
| Never trust `userId`, `itemTypeId` or `isSystem` from the form | every action |

File upload (Cloudflare R2) is undecided, so this design only assumes `createItem` receives an already-uploaded `fileUrl`.

## Routing: `/items/[type]`

The segment is the type's slug: `/items/snippets`, `/items/prompts`, `/items/notes`, `/items/commands`, `/items/links`, `/items/files`, `/items/images`.

```tsx
// app/items/[type]/page.tsx (sketch)
export default async function ItemsPage({ params }: PageProps<"/items/[type]">) {
  const { type } = await params;            // params is a Promise in Next 16
  const itemType = await getItemTypeBySlug(type);
  if (!itemType) notFound();                // unknown slug: 404
  const items = await getItemsByType(userId, type);
  return <ItemList type={itemType} items={items} />;
}
```

Notes:
- Wrap the data part in `<Suspense>` and call `connection()` first, as `app/dashboard/page.tsx` does.
- **Protecting the route:** the proxy only covers `/dashboard` and `/profile`. Add `/items/:path*` to its matcher, and add `app/items/layout.tsx` wrapping `AppShell` (like `profile/layout.tsx`). This keeps the URLs the sidebar already uses.

### How the drawer opens

| Option | How | Verdict |
| --- | --- | --- |
| Query params | `/items/snippets?item=<id>` opens, `?new=1` creates | **Recommended.** Simple, shareable, survives refresh. A card is a `Link`, so no client state for open or closed |
| Parallel and intercepting routes | `@drawer/(.)[id]` | More files and edge cases |

## Components

| Component | Runs on | Job |
| --- | --- | --- |
| `page.tsx` | server | validate slug, fetch data, read `?item` and `?new` |
| `ItemList` | server | card grid, empty state, header with type icon, name, count and a "New" button |
| `ItemCard` (exists) | server | summary card; already adapts to type |
| `ItemDrawer` | client | `Sheet` with three modes (view, edit, create); open and close; unsaved-changes guard |
| `ItemForm` | client | `useActionState` with `createItem` or `updateItem`; shows field errors; toast on success; closes drawer |
| `ItemFields` | client | **type-specific fields**, chosen by content kind (see below) |
| `ItemContent` | server or client | **type-specific read view** (see below) |
| `DeleteItemDialog` | client | confirm, call `deleteItem`, toast, close drawer |

### Where type-specific logic lives

| Concern | Lives in |
| --- | --- |
| Which form fields show | `ItemFields`: text fields (content, plus language for snippets and commands), URL field, file upload |
| How an item is displayed | `ItemContent`: code block (snippet, command), prose (prompt, note), link out (link), preview (image), download (file) |
| Card preview line | `ItemCard.getPreview` |
| Icon and color | database row, mapped by `item-type-icons.ts` and `item-type-colors.ts` |
| Validation | `item-schemas.ts`, by content kind |
| Pro gating | server (`createItem`), with a lock or upsell in the UI |

Custom Pro types come free later: a user type is another `ItemType` row with one of the three content kinds, so the same route, schemas and form handle it.

## Data flow

```
Read:   /items/snippets?item=abc
        page.tsx (server) -> lib/db/items.ts -> Prisma -> ItemList + ItemDrawer

Write:  ItemForm (client) -> actions/items.ts
          -> auth() -> validate by content kind -> plan check -> db write
          -> revalidate -> { success, item } or { fieldErrors } -> toast, close drawer
```

## Suggested build order

1. Replace the hard-coded demo user in `lib/db/items.ts` with a `userId` argument.
2. Add `getItemsByType`, `getItemById`, `getItemTypeBySlug`, the proxy matcher, layout, page and `ItemList` (read-only; this fixes the dead sidebar links).
3. Add `item-schemas.ts` and `actions/items.ts` with Vitest tests (auth, validation per kind, ownership, plan limits).
4. Add the drawer, form, fields, content view and delete dialog.
5. Add tags and collection assignment.
6. Add file and image upload once R2 limits are decided.

## Open questions

- Text editor: plain textarea, a code editor (CodeMirror or Monaco), or markdown preview?
- R2 upload flow, size limit and allowed MIME types.
- Is `lastUsedAt` updated when the drawer opens, or only on copy?
