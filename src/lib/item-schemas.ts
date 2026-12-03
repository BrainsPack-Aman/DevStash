import { z } from "zod";

const optionalText = z
  .string()
  .nullish()
  .transform((value) => value?.trim() || null);

export const updateItemSchema = z.object({
  title: z.string().trim().min(1, "Title is required."),
  description: optionalText,
  content: z
    .string()
    .nullish()
    .transform((value) => (value && value.trim() ? value : null)),
  language: optionalText,
  url: z
    .string()
    .nullish()
    .transform((value) => value?.trim() || null)
    .refine((value) => value === null || z.url().safeParse(value).success, "Enter a valid URL."),
  tags: z
    .array(z.string().trim().min(1))
    .default([])
    .transform((tags) => [...new Set(tags)]),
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
    title: z.string().trim().min(1, "Title is required."),
    description: optionalText,
    content: z
      .string()
      .nullish()
      .transform((value) => (value && value.trim() ? value : null)),
    language: optionalText,
    url: z
      .string()
      .nullish()
      .transform((value) => value?.trim() || null)
      .refine((value) => value === null || z.url().safeParse(value).success, "Enter a valid URL."),
    tags: z
      .array(z.string().trim().min(1))
      .default([])
      .transform((tags) => [...new Set(tags)]),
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
    };
  });

export type CreateItemInput = z.input<typeof createItemSchema>;
export type CreateItemData = z.output<typeof createItemSchema>;
