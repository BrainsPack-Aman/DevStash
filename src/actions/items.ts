"use server";

import { auth } from "@/auth";
import {
  createItem as createItemInDb,
  deleteItem as deleteItemInDb,
  updateItem as updateItemInDb,
} from "@/lib/db/items";
import { getFieldErrors } from "@/lib/form-errors";
import {
  createItemSchema,
  updateItemSchema,
  type CreateItemInput,
  type UpdateItemInput,
} from "@/lib/item-schemas";
import type { FieldErrors } from "@/types/auth";
import type { ItemDetail } from "@/types/dashboard";

export type UpdateItemResult =
  | { success: true; data: ItemDetail }
  | { success: false; error: string; fieldErrors?: FieldErrors };

export async function createItem(data: CreateItemInput): Promise<UpdateItemResult> {
  // The owner always comes from the session, never from the payload.
  const userId = (await auth())?.user?.id;
  if (!userId) return { success: false, error: "Your session has expired. Sign in again." };

  const parsed = createItemSchema.safeParse(data);
  if (!parsed.success) {
    const fieldErrors = getFieldErrors(parsed.error);
    return { success: false, error: Object.values(fieldErrors)[0] ?? "Invalid item.", fieldErrors };
  }

  try {
    const item = await createItemInDb(userId, parsed.data);
    if (!item) return { success: false, error: "That item type is not available." };
    return { success: true, data: item };
  } catch (error) {
    console.error("Creating the item failed:", error);
    return { success: false, error: "Something went wrong. Please try again." };
  }
}

export type DeleteItemResult = { success: true } | { success: false; error: string };

export async function deleteItem(itemId: string): Promise<DeleteItemResult> {
  // The owner always comes from the session, never from the caller.
  const userId = (await auth())?.user?.id;
  if (!userId) return { success: false, error: "Your session has expired. Sign in again." };

  try {
    const deleted = await deleteItemInDb(userId, itemId);
    if (!deleted) return { success: false, error: "Item not found." };
    return { success: true };
  } catch (error) {
    console.error("Deleting the item failed:", error);
    return { success: false, error: "Something went wrong. Please try again." };
  }
}

export async function updateItem(itemId: string, data: UpdateItemInput): Promise<UpdateItemResult> {
  // The owner always comes from the session, never from the payload.
  const userId = (await auth())?.user?.id;
  if (!userId) return { success: false, error: "Your session has expired. Sign in again." };

  const parsed = updateItemSchema.safeParse(data);
  if (!parsed.success) {
    const fieldErrors = getFieldErrors(parsed.error);
    return { success: false, error: Object.values(fieldErrors)[0] ?? "Invalid item.", fieldErrors };
  }

  try {
    const item = await updateItemInDb(userId, itemId, parsed.data);
    if (!item) return { success: false, error: "Item not found." };
    return { success: true, data: item };
  } catch (error) {
    console.error("Updating the item failed:", error);
    return { success: false, error: "Something went wrong. Please try again." };
  }
}
