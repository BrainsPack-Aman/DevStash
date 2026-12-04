"use client";

import { useState } from "react";

import FileTypeIcon from "@/components/dashboard/FileTypeIcon";
import { UPLOAD_KINDS } from "@/lib/file-types";
import { itemTintStyle } from "@/lib/item-type-colors";
import type { DashboardItem } from "@/types/dashboard";

/**
 * A small square on a card: the thumbnail of an image item (through the private download proxy),
 * or the icon of a file by its extension. A thumbnail that cannot load falls back to the icon.
 */
export default function FilePreviewSquare({ item }: { item: DashboardItem }) {
  const [failed, setFailed] = useState(false);
  const isImage = Boolean(item.fileFormat && UPLOAD_KINDS.image.extensions[item.fileFormat]);

  return (
    <div
      className="text-item flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md border"
      style={itemTintStyle(item.type.color)}
    >
      {isImage && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element -- streamed through the private download proxy
        <img
          src={`/api/items/${encodeURIComponent(item.id)}/download?inline=1`}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
          className="size-full object-cover"
        />
      ) : (
        <FileTypeIcon format={item.fileFormat} className="size-6" />
      )}
    </div>
  );
}
