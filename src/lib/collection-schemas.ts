import { z } from "zod";

export const COLLECTION_LIMITS = {
  name: 100,
  description: 500,
} as const;

export const createCollectionSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Name is required.")
    .max(COLLECTION_LIMITS.name, `Name can be at most ${COLLECTION_LIMITS.name} characters.`),
  description: z
    .string()
    .max(COLLECTION_LIMITS.description, `Description can be at most ${COLLECTION_LIMITS.description} characters.`)
    .nullish()
    .transform((value) => value?.trim() || null),
});

export type CreateCollectionInput = z.input<typeof createCollectionSchema>;
