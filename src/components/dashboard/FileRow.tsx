"use client";

import { useState } from "react";
import { Download, File, FileCode, FileJson, FileSpreadsheet, FileText, type LucideIcon } from "lucide-react";
import { toast } from "sonner";

import { useIsCreatedHere } from "@/components/dashboard/CreatedItems";
import { useIsItemDeleted, useOpenItem } from "@/components/dashboard/ItemDrawer";
import { Button } from "@/components/ui/button";
import { downloadItemFile } from "@/lib/download-file";
import { fileIconName, type FileIconName } from "@/lib/file-icons";
import { formatBytes } from "@/lib/file-types";
import { formatShortDate } from "@/lib/format";
import { itemTintStyle } from "@/lib/item-type-colors";
import { ITEM_TOASTER_ID } from "@/lib/toaster";
import type { DashboardItem } from "@/types/dashboard";

const ICONS: Record<FileIconName, LucideIcon> = { FileText, FileJson, FileSpreadsheet, FileCode, File };

/** One file as a row of the Files list: icon, name, size, date and a download button. */
export default function FileRow({ item, index = 0 }: { item: DashboardItem; index?: number }) {
  const openItem = useOpenItem();
  const isDeleted = useIsItemDeleted(item.id);
  const createdHere = useIsCreatedHere(item.id);
  const [downloading, setDownloading] = useState(false);

  if (isDeleted) return null;

  const name = item.fileName ?? item.title;
  const Icon = ICONS[fileIconName(item.fileFormat)];

  async function download(event: React.MouseEvent) {
    // The row opens the drawer; the button only downloads.
    event.stopPropagation();
    setDownloading(true);
    const result = await downloadItemFile(item.id, name);
    setDownloading(false);
    if (result !== "ok") {
      toast.error(
        result === "missing" ? "This file is no longer available." : "The file could not be downloaded.",
        { toasterId: ITEM_TOASTER_ID },
      );
    }
  }

  return (
    <li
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
      style={createdHere ? undefined : { animationDelay: `${Math.min(index, 12) * 40}ms` }}
      className="animate-in fade-in flex cursor-pointer flex-col gap-3 rounded-lg border bg-card p-3 outline-none transition-colors duration-300 hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring/50 motion-reduce:animate-none sm:flex-row sm:items-center sm:gap-4"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span
          className="text-item flex size-10 shrink-0 items-center justify-center rounded-md"
          style={itemTintStyle(item.type.color)}
        >
          <Icon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="truncate font-heading font-medium" title={name}>
            {item.title}
          </p>
          {item.title !== name && (
            <p className="truncate text-xs text-muted-foreground" title={name}>
              {name}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-0.5 text-xs text-muted-foreground sm:w-24 sm:text-right">
        <span className="uppercase sm:hidden">Size</span>
        <span className="text-foreground sm:text-muted-foreground">
          {item.fileSize != null ? formatBytes(item.fileSize) : "—"}
        </span>
      </div>
      <div className="flex flex-col gap-0.5 text-xs text-muted-foreground sm:w-28 sm:text-right">
        <span className="uppercase sm:hidden">Uploaded</span>
        <span className="text-foreground sm:text-muted-foreground">{formatShortDate(item.createdAt)}</span>
      </div>

      <Button
        type="button"
        size="sm"
        variant="outline"
        className="self-start sm:self-auto"
        onClick={download}
        onKeyDown={(event) => event.stopPropagation()}
        disabled={downloading}
        aria-label={`Download ${name}`}
      >
        <Download className="size-4" />
        {downloading ? "Downloading…" : "Download"}
      </Button>
    </li>
  );
}
