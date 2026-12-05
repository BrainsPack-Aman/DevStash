"use server";

import { auth } from "@/auth";
import {
  collectionItemIdsSchema,
  DUPLICATE_NAME_MESSAGE,
  updateCollectionSchema,
  type UpdateCollectionInput,
} from "@/lib/collection-schemas";
import {
  addItemsToCollection as addItemsToCollectionInDb,
  deleteCollection as deleteCollectionInDb,
  isCollectionNameTaken,
  listItemOptions,
  removeItemFromCollection as removeItemFromCollectionInDb,
  setCollectionFavorite as setCollectionFavoriteInDb,
  updateCollection as updateCollectionInDb,
} from "@/lib/db/collections";
import { getFieldErrors } from "@/lib/form-errors";
import type { FieldErrors } from "@/types/auth";
import type { DashboardCollection, ItemOption } from "@/types/dashboard";

export type UpdateCollectionResult =
  | { success: true; data: DashboardCollection }
  | { success: false; error: string; fieldErrors?: FieldErrors };

export type DeleteCollectionResult = { success: true } | { success: false; error: string };

export async function updateCollection(id: string, data: UpdateCollectionInput): Promise<UpdateCollectionResult> {
  // The owner always comes from the session, never from the caller.
  const userId = (await auth())?.user?.id;
  if (!userId) return { success: false, error: "Your session has expired. Sign in again." };

  const parsed = updateCollectionSchema.safeParse(data);
  if (!parsed.success) {
    const fieldErrors = getFieldErrors(parsed.error);
    return { success: false, error: Object.values(fieldErrors)[0] ?? "Invalid collection.", fieldErrors };
  }

  try {
    if (await isCollectionNameTaken(userId, parsed.data.name, id)) {
      return { success: false, error: DUPLICATE_NAME_MESSAGE, fieldErrors: { name: DUPLICATE_NAME_MESSAGE } };
    }
    const collection = await updateCollectionInDb(userId, id, parsed.data);
    if (!collection) return { success: false, error: "Collection not found." };
    return { success: true, data: collection };
  } catch (error) {
    console.error("Updating the collection failed:", error);
    return { success: false, error: "Something went wrong. Please try again." };
  }
}

/** Deletes the collection only; the items in it are kept. */
export async function deleteCollection(id: string): Promise<DeleteCollectionResult> {
  const userId = (await auth())?.user?.id;
  if (!userId) return { success: false, error: "Your session has expired. Sign in again." };

  try {
    const deleted = await deleteCollectionInDb(userId, id);
    if (!deleted) return { success: false, error: "Collection not found." };
    return { success: true };
  } catch (error) {
    console.error("Deleting the collection failed:", error);
    return { success: false, error: "Something went wrong. Please try again." };
  }
}

export type ItemOptionsResult = { success: true; data: ItemOption[] } | { success: false; error: string };

/** The user's items for a picker; with a collection id, only those not in it yet. */
export async function getItemOptions(collectionId?: string): Promise<ItemOptionsResult> {
  const userId = (await auth())?.user?.id;
  if (!userId) return { success: false, error: "Your session has expired. Sign in again." };

  try {
    const options = await listItemOptions(userId, collectionId);
    if (!options) return { success: false, error: "Collection not found." };
    return { success: true, data: options };
  } catch (error) {
    console.error("Loading the items failed:", error);
    return { success: false, error: "Something went wrong. Please try again." };
  }
}

export type AddItemsResult = { success: true; added: number } | { success: false; error: string };

/** Puts items in a collection; items already in it are skipped. */
export async function addItemsToCollection(collectionId: string, itemIds: string[]): Promise<AddItemsResult> {
  const userId = (await auth())?.user?.id;
  if (!userId) return { success: false, error: "Your session has expired. Sign in again." };

  const parsed = collectionItemIdsSchema.safeParse(itemIds);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid items." };

  try {
    const added = await addItemsToCollectionInDb(userId, collectionId, parsed.data);
    if (added === null) return { success: false, error: "Collection not found." };
    return { success: true, added };
  } catch (error) {
    console.error("Adding items to the collection failed:", error);
    return { success: false, error: "Something went wrong. Please try again." };
  }
}

/** Takes an item out of a collection; the item itself is kept. */
export async function removeItemFromCollection(collectionId: string, itemId: string): Promise<DeleteCollectionResult> {
  const userId = (await auth())?.user?.id;
  if (!userId) return { success: false, error: "Your session has expired. Sign in again." };

  try {
    const removed = await removeItemFromCollectionInDb(userId, collectionId, itemId);
    if (!removed) return { success: false, error: "Collection not found." };
    return { success: true };
  } catch (error) {
    console.error("Removing the item from the collection failed:", error);
    return { success: false, error: "Something went wrong. Please try again." };
  }
}

export type SetCollectionFavoriteResult =
  | { success: true; data: { isFavorite: boolean } }
  | { success: false; error: string };

/** Marks the user's collection as a favorite or not. Sets a value, so a repeated request changes nothing. */
export async function setCollectionFavorite(
  collectionId: string,
  favorite: boolean,
): Promise<SetCollectionFavoriteResult> {
  const userId = (await auth())?.user?.id;
  if (!userId) return { success: false, error: "Your session has expired. Sign in again." };

  if (typeof collectionId !== "string" || !collectionId || collectionId.length > 60 || typeof favorite !== "boolean") {
    return { success: false, error: "Collection not found." };
  }

  try {
    const updated = await setCollectionFavoriteInDb(userId, collectionId, favorite);
    if (!updated) return { success: false, error: "Collection not found." };
    return { success: true, data: { isFavorite: favorite } };
  } catch (error) {
    console.error("Changing the collection favorite failed:", error);
    return { success: false, error: "Something went wrong. Please try again." };
  }
}
