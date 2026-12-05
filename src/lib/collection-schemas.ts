import { z } from "zod";

export const COLLECTION_LIMITS = {
  name: 100,
  description: 500,
} as const;

const collectionFields = {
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
};

/** Shown under the name field when the user already has a collection with that name. */
export const DUPLICATE_NAME_MESSAGE = "You already have a collection with this name.";

/** Most items one request may put in a collection. */
export const MAX_COLLECTION_ITEM_IDS = 500;

const itemIdsSchema = z
  .array(z.string().min(1).max(60))
  .max(MAX_COLLECTION_ITEM_IDS, "Too many items at once.")
  .transform((ids) => [...new Set(ids)]);

/** Creating a collection can also put existing items in it. */
export const createCollectionSchema = z.object({
  ...collectionFields,
  itemIds: itemIdsSchema.default([]),
});

/** Ids of items to add to a collection that exists. */
export const collectionItemIdsSchema = itemIdsSchema.refine((ids) => ids.length > 0, "Choose at least one item.");

export type CreateCollectionInput = z.input<typeof createCollectionSchema>;

/** Editing a collection changes the same fields, under the same rules, as creating one. */
export const updateCollectionSchema = z.object(collectionFields);

export type UpdateCollectionInput = z.input<typeof updateCollectionSchema>;
