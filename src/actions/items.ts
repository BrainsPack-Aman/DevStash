"use server";

import { z } from "zod";

import { auth } from "@/auth";
import { suggestWithAi } from "@/lib/ai/suggest";
import { canStartDraft, draftState } from "@/lib/ai-credits";
import { addDraftCall, findDraft, getAiQuota, startDraft } from "@/lib/db/ai-drafts";
import { deleteAsset, getAsset, isCloudinaryConfigured, kindOfPublicId } from "@/lib/cloudinary";
import {
  createItem as createItemInDb,
  deleteItem as deleteItemInDb,
  getItemFile,
  isFilePublicIdUsed,
  setItemFavorite as setItemFavoriteInDb,
  setItemPinned as setItemPinnedInDb,
  updateItem as updateItemInDb,
} from "@/lib/db/items";
import { UPLOAD_KINDS } from "@/lib/file-types";
import { getFieldErrors } from "@/lib/form-errors";
import { normalizeUrl, type AiSuggestion, type LinkMetadata } from "@/lib/item-guess";
import { fetchPageMetadata } from "@/lib/link-metadata";
import { checkActionRateLimit, rateLimitMessage } from "@/lib/rate-limit";
import {
  createFileItemSchema,
  createItemSchema,
  UPLOAD_ITEM_TYPES,
  type CreateFileItemInput,
  ITEM_LIMITS,
  NEW_ITEM_TYPES,
  updateItemSchema,
  type CreateItemInput,
  type NewItemTypeValue,
  type UpdateItemInput,
} from "@/lib/item-schemas";
import type { FieldErrors } from "@/types/auth";
import type { ItemDetail } from "@/types/dashboard";

export type UpdateItemResult =
  | { success: true; data: ItemDetail }
  | { success: false; error: string; fieldErrors?: FieldErrors };

/**
 * `draftId` is the AI draft of the dialog, when AI fill helped: creating the item then uses one
 * free credit. An unknown, used or foreign draft is ignored and the item is created anyway.
 */
export async function createItem(data: CreateItemInput, draftId?: string): Promise<UpdateItemResult> {
  // The owner always comes from the session, never from the payload.
  const userId = (await auth())?.user?.id;
  if (!userId) return { success: false, error: "Your session has expired. Sign in again." };

  const parsed = createItemSchema.safeParse(data);
  if (!parsed.success) {
    const fieldErrors = getFieldErrors(parsed.error);
    return { success: false, error: Object.values(fieldErrors)[0] ?? "Invalid item.", fieldErrors };
  }

  try {
    const item = await createItemInDb(
      userId,
      parsed.data,
      typeof draftId === "string" && draftId.length > 0 && draftId.length <= 60 ? draftId : undefined,
    );
    if (!item) return { success: false, error: "That item type is not available." };
    return { success: true, data: item };
  } catch (error) {
    console.error("Creating the item failed:", error);
    return { success: false, error: "Something went wrong. Please try again." };
  }
}

/** Removes an upload that no item uses; best effort, because the item is not saved either way. */
async function discardUnusedUpload(publicId: string, resourceType: "image" | "raw") {
  try {
    if (!(await isFilePublicIdUsed(publicId))) await deleteAsset(publicId, resourceType);
  } catch (error) {
    console.error("Cleaning up an unused upload failed:", error);
  }
}

/**
 * Creates a file or image item from an upload made through `/api/upload`. The public ID must be in
 * the user's own folder and exist in Cloudinary; its size, format and original name are read back
 * from Cloudinary, not from the client. If saving fails, the stored file is removed again.
 */
export async function createFileItem(data: CreateFileItemInput): Promise<UpdateItemResult> {
  const userId = (await auth())?.user?.id;
  if (!userId) return { success: false, error: "Your session has expired. Sign in again." };

  const parsed = createFileItemSchema.safeParse(data);
  if (!parsed.success) {
    const fieldErrors = getFieldErrors(parsed.error);
    return { success: false, error: Object.values(fieldErrors)[0] ?? "Invalid item.", fieldErrors };
  }
  const { kind, publicId, ...fields } = parsed.data;

  if (kindOfPublicId(userId, publicId) !== kind) return { success: false, error: "That upload was not found." };
  if (!isCloudinaryConfigured()) return { success: false, error: "File uploads are not available right now." };
  const resourceType = UPLOAD_KINDS[kind].resourceType;

  try {
    const asset = await getAsset(publicId, resourceType);
    if (!asset || !asset.format) return { success: false, error: "That upload was not found." };
    if (await isFilePublicIdUsed(publicId)) return { success: false, error: "That upload is already in use." };

    const extension = asset.format === "jpeg" ? "jpg" : asset.format;
    const mimeType = UPLOAD_KINDS[kind].extensions[extension] ?? UPLOAD_KINDS[kind].extensions[asset.format];
    if (!mimeType) return { success: false, error: "That file type is not allowed." };

    const slug = UPLOAD_ITEM_TYPES.find((type) => type.value === kind)!.slug;
    let item;
    try {
      item = await createItemInDb(userId, {
        slug,
        contentType: "FILE",
        title: fields.title,
        description: fields.description,
        content: null,
        url: null,
        language: null,
        tags: fields.tags,
        collectionIds: fields.collectionIds,
        file: {
          publicId: asset.publicId,
          url: asset.secureUrl,
          resourceType,
          format: asset.format,
          mimeType,
          fileName: asset.originalFilename ?? `file.${asset.format}`,
          fileSize: asset.bytes,
        },
      });
    } catch (error) {
      await discardUnusedUpload(publicId, resourceType);
      throw error;
    }
    if (!item) {
      await discardUnusedUpload(publicId, resourceType);
      return { success: false, error: "That item type is not available." };
    }
    return { success: true, data: item };
  } catch (error) {
    console.error("Creating the file item failed:", error);
    return { success: false, error: "Something went wrong. Please try again." };
  }
}

export type LinkMetadataResult =
  | { success: true; data: LinkMetadata }
  | { success: false; error: string };

/** Reads the title and description of a web page, for the New item form to fill in. */
export async function fetchLinkMetadata(url: string): Promise<LinkMetadataResult> {
  const userId = (await auth())?.user?.id;
  if (!userId) return { success: false, error: "Your session has expired. Sign in again." };

  const address = normalizeUrl(url);
  if (!address) return { success: false, error: "Enter a valid URL." };

  const limit = await checkActionRateLimit("linkMetadata", userId);
  if (!limit.success) return { success: false, error: rateLimitMessage(limit.reset) };

  try {
    return { success: true, data: await fetchPageMetadata(address) };
  } catch {
    // A page that cannot be read is normal (offline, blocked, not HTML); the form keeps its guess.
    return { success: false, error: "Could not read that page." };
  }
}

export type SuggestFailureReason =
  | "unauthorized"
  | "invalid"
  | "rate-limited"
  | "no-credits"
  | "draft-limit"
  | "unavailable"
  | "failed";

export type SuggestItemResult =
  | { success: true; data: { suggestion: AiSuggestion; draftId: string } }
  | { success: false; reason: SuggestFailureReason; error: string };

const suggestInputSchema = z.object({
  draftId: z.string().max(60).optional(),
  text: z.string().max(ITEM_LIMITS.content),
  forcedType: z.enum(NEW_ITEM_TYPES.map((type) => type.value) as [NewItemTypeValue, ...NewItemTypeValue[]]).optional(),
  linkMetadata: z
    .object({ title: z.string().max(500).nullish(), description: z.string().max(1000).nullish() })
    .optional(),
});

export type SuggestItemInput = z.input<typeof suggestInputSchema>;

function suggestFailure(reason: SuggestFailureReason, error: string): SuggestItemResult {
  return { success: false, reason, error };
}

/**
 * Asks the AI to fill in the New item form. Free users get a few items with AI fill (see
 * `src/lib/ai-credits.ts`); a call that fails, or cannot run because the key is missing, costs
 * nothing. The credit is used only when an item is created from the draft this returns.
 */
export async function suggestItemDetails(input: SuggestItemInput): Promise<SuggestItemResult> {
  const userId = (await auth())?.user?.id;
  if (!userId) return suggestFailure("unauthorized", "Your session has expired. Sign in again.");

  const parsed = suggestInputSchema.safeParse(input);
  if (!parsed.success || !parsed.data.text.trim()) return suggestFailure("invalid", "Nothing to suggest from.");
  const { draftId, text, forcedType, linkMetadata } = parsed.data;

  const limit = await checkActionRateLimit("aiSuggest", userId);
  if (!limit.success) return suggestFailure("rate-limited", rateLimitMessage(limit.reset));

  try {
    const quota = await getAiQuota(userId);
    if (!quota) return suggestFailure("unauthorized", "Your session has expired. Sign in again.");

    // Reuse the dialog's own draft while it has calls left; any other id is treated as no draft.
    let reuse: string | null = null;
    if (draftId) {
      const draft = await findDraft(userId, draftId);
      const state = draft ? draftState(draft) : "closed";
      if (state === "limit") return suggestFailure("draft-limit", "Suggestions for this item are used up.");
      if (draft && state === "reusable") reuse = draft.id;
    }
    if (!reuse && !canStartDraft(quota)) {
      return suggestFailure("no-credits", "You have used your free AI fills.");
    }

    const address = forcedType && forcedType !== "link" ? null : normalizeUrl(text);
    const result = await suggestWithAi({
      text,
      forcedType,
      link: address ? { url: address, ...linkMetadata } : undefined,
    });
    if (!result.ok) {
      return suggestFailure(result.reason, "AI suggestions are not available right now.");
    }

    // Only a successful answer is counted: it joins the draft, or starts one.
    if (reuse) {
      await addDraftCall(userId, reuse);
    } else {
      reuse = await startDraft(userId);
    }
    return { success: true, data: { suggestion: result.data, draftId: reuse } };
  } catch (error) {
    console.error("Suggesting item details failed:", error);
    return suggestFailure("failed", "AI suggestions are not available right now.");
  }
}

export type DeleteItemResult = { success: true } | { success: false; error: string };

export async function deleteItem(itemId: string): Promise<DeleteItemResult> {
  // The owner always comes from the session, never from the caller.
  const userId = (await auth())?.user?.id;
  if (!userId) return { success: false, error: "Your session has expired. Sign in again." };

  try {
    // The stored file is found from the item's own row, and only if the item is this user's. It is
    // deleted first: if that fails the item stays and the user can retry, and if the item delete
    // then fails the item is left with a file that is gone, which the drawer shows as unavailable
    // and a retry cleans up (a missing asset counts as deleted).
    const file = await getItemFile(userId, itemId);
    if (file) {
      if (!isCloudinaryConfigured()) return { success: false, error: "Files are not available right now." };
      await deleteAsset(file.publicId, file.resourceType);
    }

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

export type SetFavoriteResult =
  | { success: true; data: { isFavorite: boolean } }
  | { success: false; error: string };

const favoriteInputSchema = z.object({ id: z.string().min(1).max(60), favorite: z.boolean() });

/** Marks the user's item as a favorite or not. Sets a value, so a repeated request changes nothing. */
export async function setItemFavorite(itemId: string, favorite: boolean): Promise<SetFavoriteResult> {
  // The owner always comes from the session, never from the caller.
  const userId = (await auth())?.user?.id;
  if (!userId) return { success: false, error: "Your session has expired. Sign in again." };

  const parsed = favoriteInputSchema.safeParse({ id: itemId, favorite });
  if (!parsed.success) return { success: false, error: "Item not found." };

  try {
    const updated = await setItemFavoriteInDb(userId, parsed.data.id, parsed.data.favorite);
    if (!updated) return { success: false, error: "Item not found." };
    return { success: true, data: { isFavorite: parsed.data.favorite } };
  } catch (error) {
    console.error("Changing the item favorite failed:", error);
    return { success: false, error: "Something went wrong. Please try again." };
  }
}

export type SetPinnedResult =
  | { success: true; data: { isPinned: boolean } }
  | { success: false; error: string };

const pinnedInputSchema = z.object({ id: z.string().min(1).max(60), pinned: z.boolean() });

/** Pins or unpins the user's item. Sets a value, so a repeated request changes nothing. */
export async function setItemPinned(itemId: string, pinned: boolean): Promise<SetPinnedResult> {
  // The owner always comes from the session, never from the caller.
  const userId = (await auth())?.user?.id;
  if (!userId) return { success: false, error: "Your session has expired. Sign in again." };

  const parsed = pinnedInputSchema.safeParse({ id: itemId, pinned });
  if (!parsed.success) return { success: false, error: "Item not found." };

  try {
    const updated = await setItemPinnedInDb(userId, parsed.data.id, parsed.data.pinned);
    if (!updated) return { success: false, error: "Item not found." };
    return { success: true, data: { isPinned: parsed.data.pinned } };
  } catch (error) {
    console.error("Changing the item pin failed:", error);
    return { success: false, error: "Something went wrong. Please try again." };
  }
}
