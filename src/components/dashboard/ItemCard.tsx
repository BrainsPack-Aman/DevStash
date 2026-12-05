"use client";

import { useState } from "react";
import { Check, Copy, Download, Loader2, Pin, Star } from "lucide-react";
import { toast } from "sonner";

import FilePreviewSquare from "@/components/dashboard/FilePreviewSquare";
import { useIsCreatedHere } from "@/components/dashboard/CreatedItems";
import { useIsItemDeleted, useOpenItem } from "@/components/dashboard/ItemDrawer";
import ItemTypeIcon from "@/components/dashboard/ItemTypeIcon";
import { DASHBOARD_CARD_CLASS, DASHBOARD_CARD_STATIC_CLASS } from "@/lib/card-styles";
import { downloadItemFile } from "@/lib/download-file";
import { formatBytes } from "@/lib/file-types";
import { formatShortDate } from "@/lib/format";
import { itemTintStyle } from "@/lib/item-type-colors";
import { ITEM_TOASTER_ID } from "@/lib/toaster";
import type { DashboardItem } from "@/types/dashboard";

function getPreview(item: DashboardItem): string | undefined {
  if (item.contentType === "URL") return item.url ?? undefined;
  // The first line with something on it: content pasted with blank lines on top still previews.
  if (item.language) return item.content?.split("\n").find((line) => line.trim());
  return undefined;
}

/** "name.pdf · PDF · 1.2 MB" for a file or image item, so its card has something to show. */
function getFileLine(item: DashboardItem): string | undefined {
  if (item.contentType !== "FILE" || !item.fileName) return undefined;
  return [item.fileName, item.fileFormat?.toUpperCase(), item.fileSize != null ? formatBytes(item.fileSize) : null]
    .filter(Boolean)
    .join(" · ");
}

/** What the quick copy button copies: a link's URL, or the content of a text item. */
function getCopyValue(item: DashboardItem): string | null {
  return (item.contentType === "URL" ? item.url : item.content) || null;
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
  const fileLine = getFileLine(item);
  const copyValue = getCopyValue(item);
  const [copying, setCopying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const isFile = item.contentType === "FILE";
  const openItem = useOpenItem();
  const isDeleted = useIsItemDeleted(item.id);
  // The server card of an item created here replaces its temporary card in place: no second entrance.
  const replacesTemporary = useIsCreatedHere(item.id) && !animate;

  async function copy(event: React.MouseEvent) {
    // The card opens the drawer; the button only copies.
    event.stopPropagation();
    if (!copyValue || copying) return;
    try {
      let text = copyValue;
      // A list card carries only the start of a long text: get the whole of it first.
      if (item.contentTruncated) {
        setCopying(true);
        try {
          const response = await fetch(`/api/items/${encodeURIComponent(item.id)}`);
          const body = (await response.json()) as { success: boolean; data?: { content: string | null } };
          if (!response.ok || !body.success || !body.data?.content) throw new Error("No content");
          text = body.data.content;
        } finally {
          setCopying(false);
        }
      }
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // The browser can block the clipboard; there is nothing useful to show.
    }
  }

  async function download(event: React.MouseEvent) {
    // The card opens the drawer; the button only downloads.
    event.stopPropagation();
    setDownloading(true);
    const result = await downloadItemFile(item.id, item.fileName ?? item.title);
    setDownloading(false);
    if (result !== "ok") {
      toast.error(
        result === "missing" ? "This file is no longer available." : "The file could not be downloaded.",
        { toasterId: ITEM_TOASTER_ID },
      );
    }
  }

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
      className={`${replacesTemporary ? DASHBOARD_CARD_STATIC_CLASS : DASHBOARD_CARD_CLASS} flex min-h-36 cursor-pointer flex-col gap-3 border-l-[3px]`}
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

      <div className="flex items-start gap-3">
        {item.contentType === "FILE" && <FilePreviewSquare item={item} />}
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-heading font-medium">{item.title}</h3>
          <p className="line-clamp-2 text-sm text-muted-foreground">{item.description}</p>
        </div>
      </div>

      {preview && (
        <code className="block truncate rounded-md border bg-background px-2.5 py-1.5 font-mono text-xs text-muted-foreground">
          {preview}
        </code>
      )}

      {fileLine && (
        <p className="truncate rounded-md border bg-background px-2.5 py-1.5 text-xs text-muted-foreground" title={fileLine}>
          {fileLine}
        </p>
      )}

      {(item.tags.length > 0 || copyValue || isFile) && (
        <div className="mt-auto flex items-end justify-between gap-2">
          {item.tags.length > 0 && (
            <ul className="flex min-w-0 flex-wrap gap-1.5">
              {item.tags.map((tag) => (
                <li
                  key={tag}
                  title={`#${tag}`}
                  className="max-w-full truncate rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground"
                >
                  #{tag}
                </li>
              ))}
            </ul>
          )}
          {isFile && (
            <button
              type="button"
              onClick={download}
              disabled={downloading}
              aria-label={`Download ${item.fileName ?? item.title}`}
              title="Download"
              className="-mb-1 -mr-1 ml-auto shrink-0 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-60"
            >
              {downloading ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
            </button>
          )}
          {copyValue && (
            <button
              type="button"
              onClick={copy}
              aria-label={copied ? "Copied" : `Copy ${item.title}`}
              title={copied ? "Copied" : item.contentType === "URL" ? "Copy URL" : "Copy content"}
              className="-mb-1 -mr-1 ml-auto shrink-0 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              {copied ? <Check className="size-3.5 text-primary" /> : <Copy className="size-3.5" />}
            </button>
          )}
        </div>
      )}
    </article>
  );
}
