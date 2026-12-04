"use client";

import Link from "next/link";

import { useIsItemDeleted, useOpenItem } from "@/components/dashboard/ItemDrawer";
import ItemTypeIcon from "@/components/dashboard/ItemTypeIcon";
import { formatShortDate } from "@/lib/format";
import { itemColorVar } from "@/lib/item-type-colors";
import type { DashboardCollection, FavoriteItem } from "@/types/dashboard";

// One line per favorite: clean separators, high density and a subtle hover, no cards.
const ROW_CLASS =
  "flex w-full items-center gap-3 px-2 py-1 text-left font-mono text-sm outline-none transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:ring-1 focus-visible:ring-ring/50";

/** A favorite item; a click opens it in the item drawer. */
export function FavoriteItemRow({ item }: { item: FavoriteItem }) {
  const openItem = useOpenItem();
  // Deleted from the drawer a moment ago: gone now, the refresh makes it final.
  const isDeleted = useIsItemDeleted(item.id);
  if (isDeleted) return null;

  return (
    <li>
      <button type="button" onClick={() => openItem(item.id)} className={ROW_CLASS}>
        <span className="text-item shrink-0" style={itemColorVar(item.type.color)}>
          <ItemTypeIcon iconName={item.type.icon} className="size-3.5" />
        </span>
        <span className="min-w-0 flex-1 truncate">{item.title}</span>
        <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">{item.type.name}</span>
        <span className="w-20 shrink-0 text-right text-xs text-muted-foreground">
          {formatShortDate(item.updatedAt)}
        </span>
      </button>
    </li>
  );
}

/** A favorite collection; a click goes to its page. */
export function FavoriteCollectionRow({ collection }: { collection: DashboardCollection }) {
  const type = collection.primaryType;

  return (
    <li>
      <Link href={`/collections/${collection.id}`} className={ROW_CLASS}>
        <span className={`shrink-0 ${type ? "text-item" : "text-muted-foreground"}`} style={type ? itemColorVar(type.color) : undefined}>
          <ItemTypeIcon iconName={type?.icon} className="size-3.5" />
        </span>
        <span className="min-w-0 flex-1 truncate">{collection.name}</span>
        <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">
          {collection.itemCount} {collection.itemCount === 1 ? "item" : "items"}
        </span>
        <span className="w-20 shrink-0 text-right text-xs text-muted-foreground">
          {formatShortDate(collection.updatedAt)}
        </span>
      </Link>
    </li>
  );
}
