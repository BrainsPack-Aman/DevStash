# Item Types

DevStash ships with 7 **system item types**. They are rows in the `ItemType` table (`isSystem = true`, `userId = null`), inserted by `prisma/seed.ts` from `SYSTEM_ITEM_TYPES` in `prisma/seed-data.ts`. System types cannot be edited or deleted. Custom types (`userId` set) are planned as a Pro feature.

Name, slug, icon and color are **data in the database**. Code only maps the icon name to a Lucide component (`src/lib/item-type-icons.ts`) and applies the stored color (`src/lib/item-type-colors.ts`).

> Source note: the research prompt lists `src/lib/constants.tsx`, which does not exist. Its role is split between `prisma/seed-data.ts` (names, slugs, icons, colors), `src/lib/item-type-icons.ts` (icon map) and `src/lib/item-type-colors.ts` (color helpers).

## The 7 types

| Type | Slug / route | Icon (Lucide) | Color | Content kind | Plan |
| --- | --- | --- | --- | --- | --- |
| Snippet | `snippets` → `/items/snippets` | `Code` | `#3b82f6` blue | TEXT | Free |
| Prompt | `prompts` → `/items/prompts` | `Sparkles` | `#8b5cf6` purple | TEXT | Free |
| Note | `notes` → `/items/notes` | `StickyNote` | `#fde047` yellow | TEXT | Free |
| Command | `commands` → `/items/commands` | `Terminal` | `#f97316` orange | TEXT | Free |
| Link | `links` → `/items/links` | `Link` | `#10b981` emerald | URL | Free |
| File | `files` → `/items/files` | `File` | `#6b7280` gray | FILE | **Pro** |
| Image | `images` → `/items/images` | `Image` | `#ec4899` pink | FILE | **Pro** |

### Snippet
- **Purpose:** reusable code (hooks, configs, Dockerfiles, utilities).
- **Key fields:** `title`, `description`, `content`, `language` (syntax highlighting, e.g. `typescript`, `dockerfile`).

### Prompt
- **Purpose:** saved AI prompts and prompt templates.
- **Key fields:** `title`, `description`, `content`. `language` is normally unset, since a prompt is prose.

### Note
- **Purpose:** free-form notes and written reference.
- **Key fields:** `title`, `description`, `content`. No `language`.

### Command
- **Purpose:** shell and CLI commands worth remembering (git, docker, npm).
- **Key fields:** `title`, `description`, `content`, `language` (usually `bash`).

### Link
- **Purpose:** bookmarks to docs, tools and references.
- **Key fields:** `title`, `description`, `url`. No `content`.

### File
- **Purpose:** uploaded documents (context files, configs, PDFs). Pro only.
- **Key fields:** `title`, `description`, `fileUrl` (Cloudflare R2 object key or URL), `fileName` (original name), `fileSize` (bytes).

### Image
- **Purpose:** uploaded images (screenshots, diagrams, references). Pro only.
- **Key fields:** same as File: `fileUrl`, `fileName`, `fileSize`.

## Classification by content kind

The `ContentType` enum on `Item` (`TEXT | URL | FILE`) decides which fields an item uses.

| Content kind | Types | Fields used |
| --- | --- | --- |
| **TEXT** | snippet, prompt, note, command | `content` (`@db.Text`), optional `language` |
| **URL** | link | `url` |
| **FILE** | file, image | `fileUrl`, `fileName`, `fileSize` |

The type itself does not enforce the kind. `Item.contentType` is stored per item, and the seed/forms must keep it consistent with the type.

## Shared properties

Every item has these regardless of type (`Item` model):

| Property | Type | Required | Default | Purpose |
| --- | --- | --- | --- | --- |
| `id` | String (cuid) | Yes | generated | Primary key |
| `title` | String | Yes | none | Item name |
| `description` | String | No | null | Short summary |
| `contentType` | `ContentType` (TEXT / URL / FILE) | Yes | none | Decides which content fields are used |
| `itemTypeId` | String (FK → `ItemType`) | Yes | none | The item's type. No cascade: a type with items cannot be deleted |
| `isFavorite` | Boolean | Yes | `false` | Marks a favorite |
| `isPinned` | Boolean | Yes | `false` | Pins the item to the dashboard |
| `lastUsedAt` | DateTime | No | null | Powers "Recently used" |
| `userId` | String (FK → `User`) | Yes | none | Owner. Items are deleted with the user |
| `collections` | `ItemCollection[]` | n/a | none | Many-to-many with collections |
| `tags` | `ItemTag[]` | n/a | none | Many-to-many with tags (tags are per user) |
| `createdAt` | DateTime | Yes | `now()` | Creation time |
| `updatedAt` | DateTime | Yes | auto | Last update time |

Every type (`ItemType` model) has these:

| Property | Type | Required | Purpose |
| --- | --- | --- | --- |
| `id` | String (cuid) | Yes | Primary key |
| `name` | String | Yes | Display name, e.g. "Snippet" |
| `slug` | String | Yes | URL segment, e.g. `snippets` → `/items/snippets` |
| `icon` | String | Yes | Lucide icon name, e.g. `Code` |
| `color` | String | Yes | Hex color, e.g. `#3b82f6` |
| `isSystem` | Boolean (default `false`) | Yes | `true` for the 7 built-in types |
| `userId` | String (FK → `User`) | No | Owner of a custom type. Null for system types |

`@@unique([userId, slug])` does not stop duplicate system types, because Postgres treats NULLs as distinct. The seed is idempotent (find-then-create) to cover this.

## Display differences

- **Identity everywhere:** the type's color and icon appear on item cards (a 3px left border in the type color, plus a tinted badge with icon and name), in the sidebar type list, and on collection cards (left accent in the color of the dominant type, an icon per type held, fallback to `defaultTypeId`). The hex color is passed as a `--item-color` variable and a `text-item` utility adjusts it for readability in the current theme. The tint background is the color at about 12% opacity (`1f` alpha suffix).
- **Unknown icon:** `ItemTypeIcon` falls back to the `Folder` icon when the stored icon name is not in `ITEM_TYPE_ICONS`.
- **Card preview** (`ItemCard.getPreview`):
  - URL items show the `url`.
  - Text items with a `language` (snippets, commands) show the first line of `content` in a monospace box.
  - Text items without a `language` (prompts, notes) and file items show no preview, only the title and description.
- **Pro badge:** the sidebar marks File and Image with a `PRO` badge (`PRO_TYPE_SLUGS` in `Sidebar.tsx`).
- **Drawer:** items open and are created in the quick-access side drawer for every type.

## Seed data

`prisma/seed-data.ts` seeds the demo user with 4 snippets, 3 prompts, 5 commands (bash) and 6 links. It has no Note, File or Image items. File and Image need uploaded files (R2) and are Pro only, and the demo user is not Pro.

## Open points

- File and Image storage (R2, size limits, allowed MIME types) is still undecided (project-overview, open question 8).
- The Pro restriction on File and Image is shown in the UI; this research did not verify server-side enforcement.
- The seed has no Note items, so the demo data does not exercise that type.
