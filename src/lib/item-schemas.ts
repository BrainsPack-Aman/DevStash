import { z } from "zod";

/**
 * How much each field may hold. Content is capped well under the 1 MB request limit of server
 * actions (a character can take up to 4 bytes), so an oversized paste is refused with a message
 * instead of failing in the transport.
 */
export const ITEM_LIMITS = {
  title: 200,
  description: 1000,
  content: 150_000,
  language: 40,
  url: 2048,
  tag: 40,
  tags: 20,
  collections: 50,
} as const;

function limitMessage(field: string, max: number): string {
  return `${field} can be at most ${max.toLocaleString("en-US")} characters.`;
}

const optionalText = (field: string, max: number) =>
  z
    .string()
    .max(max, limitMessage(field, max))
    .nullish()
    .transform((value) => value?.trim() || null);

const titleField = z
  .string()
  .trim()
  .min(1, "Title is required.")
  .max(ITEM_LIMITS.title, limitMessage("Title", ITEM_LIMITS.title));

const urlField = z
  .string()
  .max(ITEM_LIMITS.url, limitMessage("URL", ITEM_LIMITS.url))
  .nullish()
  .transform((value) => value?.trim() || null)
  // Only web addresses: a javascript: or data: URL would run or render as a link in the drawer.
  .refine(
    (value) => value === null || z.url({ protocol: /^https?$/ }).safeParse(value).success,
    "Enter a valid web address starting with http:// or https://.",
  );

const tagsField = z
  .array(z.string().trim().min(1).max(ITEM_LIMITS.tag, `Each tag can be at most ${ITEM_LIMITS.tag} characters.`))
  .max(ITEM_LIMITS.tags, `Use at most ${ITEM_LIMITS.tags} tags.`)
  .default([])
  .transform((tags) => [...new Set(tags)]);

/**
 * Ids of the collections to put the item in. Only a shape check: the database layer keeps the ones
 * the user owns, so an id of someone else's collection is dropped, never linked.
 */
const collectionIdsField = z
  .array(z.string().trim().min(1).max(100))
  .max(ITEM_LIMITS.collections, `Choose at most ${ITEM_LIMITS.collections} collections.`)
  .transform((ids) => [...new Set(ids)]);

/** Content with the length limit applied; `clean` decides how the text is stored. */
const contentField = (clean: (value: string | null | undefined) => string | null) =>
  z
    .string()
    .max(ITEM_LIMITS.content, limitMessage("Content", ITEM_LIMITS.content))
    .nullish()
    .transform(clean);

/**
 * Pasted content with its blank lines at the start and any whitespace at the end removed; the
 * indentation of the first real line stays. Null when nothing is left.
 */
export function tidyContent(value: string | null | undefined): string | null {
  const tidy = value?.replace(/^(?:[ \t]*\r?\n)+/, "").trimEnd();
  return tidy || null;
}

export const updateItemSchema = z.object({
  title: titleField,
  description: optionalText("Description", ITEM_LIMITS.description),
  content: contentField((value) => (value && value.trim() ? value : null)),
  language: optionalText("Language", ITEM_LIMITS.language),
  url: urlField,
  tags: tagsField,
  // Left out, the item's collections stay as they are; given (even empty), they replace them.
  collectionIds: collectionIdsField.optional(),
});

export type UpdateItemInput = z.input<typeof updateItemSchema>;

/** "a, b ,, c" becomes ["a", "b", "c"]. */
export function parseTags(value: string): string[] {
  return value
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

/** The types a new item can have, with the slug of the system item type each one is stored under. */
export const NEW_ITEM_TYPES = [
  { value: "snippet", label: "Snippet", slug: "snippets", content: true, language: true, url: false },
  { value: "prompt", label: "Prompt", slug: "prompts", content: true, language: false, url: false },
  { value: "command", label: "Command", slug: "commands", content: true, language: true, url: false },
  { value: "note", label: "Note", slug: "notes", content: true, language: false, url: false },
  { value: "link", label: "Link", slug: "links", content: false, language: false, url: true },
] as const;

export type NewItemTypeValue = (typeof NEW_ITEM_TYPES)[number]["value"];

export const createItemSchema = z
  .object({
    type: z.enum(NEW_ITEM_TYPES.map((type) => type.value) as [NewItemTypeValue, ...NewItemTypeValue[]]),
    title: titleField,
    description: optionalText("Description", ITEM_LIMITS.description),
    content: contentField(tidyContent),
    language: optionalText("Language", ITEM_LIMITS.language),
    url: urlField,
    tags: tagsField,
    collectionIds: collectionIdsField.default([]),
  })
  .superRefine((value, context) => {
    if (value.type === "link" && !value.url) {
      context.addIssue({ code: "custom", path: ["url"], message: "URL is required." });
    }
  })
  // Keep only the fields the chosen type uses, so a type switch cannot leave stray data behind.
  .transform((value) => {
    const config = NEW_ITEM_TYPES.find((type) => type.value === value.type)!;
    // No `type` in the output: the result goes straight to Prisma, which has no such column.
    return {
      slug: config.slug,
      contentType: config.url ? ("URL" as const) : ("TEXT" as const),
      title: value.title,
      description: value.description,
      content: config.content ? value.content : null,
      language: config.language ? value.language : null,
      url: config.url ? value.url : null,
      tags: value.tags,
      collectionIds: value.collectionIds,
    };
  });

export type CreateItemInput = z.input<typeof createItemSchema>;
export type CreateItemData = z.output<typeof createItemSchema>;

/** The two item types that hold an uploaded file, with the system item type each is stored under. */
export const UPLOAD_ITEM_TYPES = [
  { value: "file", label: "File", slug: "files" },
  { value: "image", label: "Image", slug: "images" },
] as const;

/**
 * A file or image item. `publicId` names an upload the user already made through `/api/upload`;
 * the server re-checks that it is theirs and reads everything else (size, format, name) from
 * Cloudinary, so nothing but the title, description and tags is taken from the client.
 */
export const createFileItemSchema = z.object({
  kind: z.enum(["file", "image"]),
  publicId: z.string().min(1, "Upload a file first.").max(300),
  title: titleField,
  description: optionalText("Description", ITEM_LIMITS.description),
  tags: tagsField,
  collectionIds: collectionIdsField.default([]),
});

export type CreateFileItemInput = z.input<typeof createFileItemSchema>;
