import type { DashboardCollection, FavoriteItem } from "@/types/dashboard";

/** How many favorites the sidebar lists before "View all favorites". */
export const SIDEBAR_FAVORITES_LIMIT = 5;

export type SidebarFavorite =
  | { kind: "item"; id: string; title: string; updatedAt: string; type: FavoriteItem["type"] }
  | { kind: "collection"; id: string; title: string; updatedAt: string };

/**
 * One list of the user's favorite items and favorite collections, most recently updated first,
 * cut to `limit`. Collections that are not favorites are ignored. Equal times keep items before
 * collections, then the order they came in.
 */
export function buildSidebarFavorites(
  collections: DashboardCollection[],
  items: FavoriteItem[],
  limit = SIDEBAR_FAVORITES_LIMIT,
): SidebarFavorite[] {
  const entries: SidebarFavorite[] = [
    ...items.map((item): SidebarFavorite => ({
      kind: "item",
      id: item.id,
      title: item.title,
      updatedAt: item.updatedAt,
      type: item.type,
    })),
    ...collections
      .filter((collection) => collection.isFavorite)
      .map((collection): SidebarFavorite => ({
        kind: "collection",
        id: collection.id,
        title: collection.name,
        updatedAt: collection.updatedAt,
      })),
  ];
  // Array.prototype.sort is stable, so equal times keep the order above.
  return entries
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .slice(0, Math.max(0, limit));
}
