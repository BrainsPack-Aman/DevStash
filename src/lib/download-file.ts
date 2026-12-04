export type DownloadResult = "ok" | "missing" | "failed";

/**
 * Downloads an item's stored file through the download proxy. It is fetched first (not a plain
 * link) so a missing file gives a result the caller can show instead of an error page.
 */
export async function downloadItemFile(itemId: string, fileName: string): Promise<DownloadResult> {
  try {
    const response = await fetch(`/api/items/${encodeURIComponent(itemId)}/download`);
    if (!response.ok) return response.status === 404 ? "missing" : "failed";

    const blobUrl = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = blobUrl;
    link.download = fileName;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 10_000);
    return "ok";
  } catch {
    return "failed";
  }
}
