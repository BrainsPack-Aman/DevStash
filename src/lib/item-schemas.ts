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
