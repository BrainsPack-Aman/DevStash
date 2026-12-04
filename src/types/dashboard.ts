import type { FieldErrors } from "@/types/auth";
export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  isPro: boolean;
  workspace: string;
}

export interface ItemType {
  id: string;
  name: string;
  slug: string;
  icon: string;
  color: string;
  isSystem: boolean;
  count: number;
}

export interface DashboardStats {
  totalItems: number;
  totalCollections: number;
  favoriteItems: number;
  favoriteCollections: number;
}

export interface CollectionTypeSummary {
  id: string;
  name: string;
  icon: string;
  color: string;
  count: number;
}

// A collection as read from the database. Its look comes from the item types inside it.
export interface DashboardCollection {
  id: string;
  name: string;
  description: string;
  isFavorite: boolean;
  itemCount: number;
  updatedAt: string;
  // most-used type (falls back to the collection's default type when empty)
  primaryType: CollectionTypeSummary | null;
  // every type present, most-used first
  types: CollectionTypeSummary[];
}

// An item as read from the database. Its look comes from its item type.
export interface DashboardItem {
  id: string;
  title: string;
  description: string;
  contentType: "TEXT" | "URL" | "FILE";
  /** In a list, only the first characters (see `contentTruncated`); the full text in an ItemDetail. */
  content: string | null;
  /** True when `content` was cut for a list; the full text comes from `/api/items/[id]`. */
  contentTruncated?: boolean;
  language: string | null;
  url: string | null;
  isFavorite: boolean;
  isPinned: boolean;
  createdAt: string;
  type: { name: string; icon: string; color: string };
  tags: string[];
  // Set for file and image items.
  fileName?: string | null;
  fileSize?: number | null;
  fileFormat?: string | null;
}

// One item with everything the drawer shows, fetched on click.
export interface ItemDetail extends DashboardItem {
  fileName: string | null;
  fileSize: number | null;
  fileFormat: string | null;
  fileMimeType: string | null;
  /** "image" or "file" when the item has a stored upload, else null. */
  fileKind: "image" | "file" | null;
  updatedAt: string;
  collections: { id: string; name: string }[];
}

/** Body of every POST /api/collections response. */
export type CreateCollectionResponse =
  | { success: true; data: DashboardCollection }
  | { success: false; error: string; fieldErrors?: FieldErrors; rateLimited?: boolean };

/** An item as the collection item pickers list it. */
export interface ItemOption {
  id: string;
  title: string;
  type: { name: string; icon: string; color: string };
}

/** One favorited item, as a row of the favorites page. */
export interface FavoriteItem {
  id: string;
  title: string;
  type: { name: string; icon: string; color: string };
  /** When the item was last changed, which is when it was favorited as far as we know. */
  updatedAt: string;
}
