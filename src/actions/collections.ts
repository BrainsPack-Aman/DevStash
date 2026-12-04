"use server";

import { auth } from "@/auth";
import { updateCollectionSchema, type UpdateCollectionInput } from "@/lib/collection-schemas";
import { deleteCollection as deleteCollectionInDb, updateCollection as updateCollectionInDb } from "@/lib/db/collections";
import { getFieldErrors } from "@/lib/form-errors";
import type { FieldErrors } from "@/types/auth";
import type { DashboardCollection } from "@/types/dashboard";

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
