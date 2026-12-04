"use client";

import { useEffect, useState } from "react";
import { Download, FileText, ImageOff } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { downloadItemFile } from "@/lib/download-file";
import { formatBytes } from "@/lib/file-types";
import { ITEM_TOASTER_ID } from "@/lib/toaster";
import type { ItemDetail } from "@/types/dashboard";

/** The stored upload of a file or image item: a preview or file details, and a download button. */
export default function FileAttachment({ item }: { item: ItemDetail }) {
  const [unavailable, setUnavailable] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const url = `/api/items/${encodeURIComponent(item.id)}/download`;
  const name = item.fileName ?? "file";
  const isPdf = item.fileKind === "file" && item.fileFormat === "pdf";
  const isText = item.fileKind === "file" && !isPdf;
  const [excerpt, setExcerpt] = useState<string | null>(null);

  // A short excerpt of a text file, read through the proxy as plain text.
  useEffect(() => {
    if (!isText) return;
    const abort = new AbortController();
    fetch(`${url}?text=1`, { signal: abort.signal })
      .then(async (response) => {
        if (response.status === 404) setUnavailable(true);
        else if (response.ok) setExcerpt(await response.text());
      })
      .catch(() => {});
    return () => abort.abort();
  }, [isText, url]);

  async function download() {
    setDownloading(true);
    const result = await downloadItemFile(item.id, name);
    setDownloading(false);
    if (result === "missing") setUnavailable(true);
    if (result !== "ok") {
      toast.error(
        result === "missing" ? "This file is no longer available." : "The file could not be downloaded.",
        { toasterId: ITEM_TOASTER_ID },
      );
    }
  }

  if (unavailable) {
    return (
      <div role="alert" className="flex items-center gap-3 rounded-md border border-dashed p-3 text-sm text-muted-foreground">
        <ImageOff className="size-5 shrink-0" aria-hidden />
        <p>This file is no longer available. You can delete the item.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {item.fileKind === "image" && (
        // eslint-disable-next-line @next/next/no-img-element -- streamed through the private download proxy
        <img
          src={`${url}?inline=1`}
          alt={item.title}
          className="max-h-80 w-full rounded-md border bg-muted/30 object-contain"
          onError={() => setUnavailable(true)}
        />
      )}
      {isPdf && (
        <iframe
          src={`${url}?inline=1#toolbar=0&navpanes=0`}
          title={`Preview of ${name}`}
          className="h-96 w-full rounded-md border bg-muted/30"
        />
      )}
      {isText && excerpt !== null && (
        <pre className="max-h-72 overflow-auto rounded-md border bg-background p-3 font-mono text-xs whitespace-pre-wrap break-words">
          {excerpt || "This file is empty."}
        </pre>
      )}
      <div className="flex items-center gap-3 rounded-md border p-3">
        <FileText className="size-6 shrink-0 text-muted-foreground" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium" title={name}>
            {name}
          </p>
          <p className="text-xs text-muted-foreground">
            {[item.fileFormat?.toUpperCase(), item.fileSize !== null ? formatBytes(item.fileSize) : null]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={download} disabled={downloading}>
          <Download className="size-4" />
          {downloading ? "Downloading…" : "Download"}
        </Button>
      </div>
    </div>
  );
}
