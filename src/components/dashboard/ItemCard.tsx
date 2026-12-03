"use client";

import { Pin, Star } from "lucide-react";

import { useIsCreatedHere } from "@/components/dashboard/CreatedItems";
import { useIsItemDeleted, useOpenItem } from "@/components/dashboard/ItemDrawer";
import ItemTypeIcon from "@/components/dashboard/ItemTypeIcon";
import { DASHBOARD_CARD_CLASS, DASHBOARD_CARD_STATIC_CLASS } from "@/lib/card-styles";
import { formatShortDate } from "@/lib/format";
import { itemTintStyle } from "@/lib/item-type-colors";
import type { DashboardItem } from "@/types/dashboard";

function getPreview(item: DashboardItem): string | undefined {
  if (item.contentType === "URL") return item.url ?? undefined;
  // The first line with something on it: content pasted with blank lines on top still previews.
  if (item.language) return item.content?.split("\n").find((line) => line.trim());
  return undefined;
}

interface ItemCardProps {
  item: DashboardItem;
  index?: number;
  /** Force the entrance animation (the temporary card of a just-created item). */
  animate?: boolean;
}

export default function ItemCard({ item, index = 0, animate = false }: ItemCardProps) {
  const type = item.type;
  const preview = getPreview(item);
  const openItem = useOpenItem();
  const isDeleted = useIsItemDeleted(item.id);
  // The server card of an item created here replaces its temporary card in place: no second entrance.
  const replacesTemporary = useIsCreatedHere(item.id) && !animate;

  // Just deleted: hide the card now; the server refresh removes it for good.
  if (isDeleted) return null;

  return (
    <article
      role="button"
      tabIndex={0}
      aria-label={`Open ${item.title}`}
      onClick={() => openItem(item.id)}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openItem(item.id);
        }
      }}
      style={{ borderLeftColor: type.color, animationDelay: `${index * 60}ms` }}
      className={`${replacesTemporary ? DASHBOARD_CARD_STATIC_CLASS : DASHBOARD_CARD_CLASS} flex cursor-pointer flex-col gap-3 border-l-[3px]`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className="text-item inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium"
          style={itemTintStyle(type.color)}
        >
          <ItemTypeIcon iconName={type.icon} className="size-3.5" />
          {type.name}
        </span>
        <div className="flex items-center gap-2 text-muted-foreground">
          {item.isPinned && <Pin className="size-3.5" aria-label="Pinned" />}
          {item.isFavorite && (
            <Star className="size-3.5 fill-favorite text-favorite" aria-label="Favorite" />
          )}
          <span className="text-xs">{formatShortDate(item.createdAt)}</span>
        </div>
      </div>

      <div className="min-w-0">
        <h3 className="truncate font-heading font-medium">{item.title}</h3>
        <p className="line-clamp-2 text-sm text-muted-foreground">{item.description}</p>
      </div>

      {preview && (
        <code className="block truncate rounded-md border bg-background px-2.5 py-1.5 font-mono text-xs text-muted-foreground">
          {preview}
        </code>
      )}

      {item.tags.length > 0 && (
        <ul className="mt-auto flex flex-wrap gap-1.5">
          {item.tags.map((tag) => (
            <li key={tag} className="rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
              #{tag}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
