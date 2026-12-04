import { NextResponse } from "next/server";

import { auth } from "@/auth";
import { isCloudinaryConfigured, signedAssetUrl } from "@/lib/cloudinary";
import { getItemFile } from "@/lib/db/items";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";

/** A header-safe version of the name, with a UTF-8 form for browsers that support it. */
function contentDisposition(type: "attachment" | "inline", fileName: string): string {
  const fallback = fileName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `${type}; filename="${fallback}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

/**
 * Streams an item's stored file to its owner. The asset is found from the item's own database row
 * (never from the request), fetched with a server-signed URL, and sent back with safe headers.
 * `?inline=1` shows an image or PDF in the page, `?text=1` returns the start of a text file as
 * plain text (the drawer previews); otherwise it downloads.
 */
/** How much of a text file the drawer preview shows. */
const TEXT_PREVIEW_BYTES = 20_000;

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = (await auth())?.user?.id;
  if (!userId) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });

  const limit = await checkRateLimit("download", getClientIp(request.headers), userId);
  if (!limit.success) return rateLimitResponse(limit.reset);

  const { id } = await params;
  try {
    const file = await getItemFile(userId, id);
    // The same answer for a missing item, someone else's item and an item without a file.
    if (!file) return NextResponse.json({ success: false, error: "File not found" }, { status: 404 });
    if (!isCloudinaryConfigured()) {
      return NextResponse.json({ success: false, error: "Files are not available right now" }, { status: 503 });
    }

    const upstream = await fetch(signedAssetUrl(file.publicId, file.resourceType, file.format), {
      cache: "no-store",
    });
    if (upstream.status === 404 || upstream.status === 401 || upstream.status === 403) {
      return NextResponse.json({ success: false, error: "File not found" }, { status: 404 });
    }
    if (!upstream.ok || !upstream.body) {
      return NextResponse.json({ success: false, error: "The file could not be loaded" }, { status: 502 });
    }

    const query = new URL(request.url).searchParams;
    const fileName = file.fileName ?? `file.${file.format ?? "bin"}`;
    const isPdf = file.format === "pdf";

    // A short text excerpt of a text file, always sent as plain text so it can never run as a page.
    if (query.get("text") === "1" && file.resourceType === "raw" && !isPdf) {
      const excerpt = new Uint8Array(await upstream.arrayBuffer()).slice(0, TEXT_PREVIEW_BYTES);
      return new Response(new TextDecoder("utf-8").decode(excerpt), {
        status: 200,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Content-Disposition": contentDisposition("inline", `${fileName}.txt`),
          "X-Content-Type-Options": "nosniff",
          "Content-Security-Policy": "default-src 'none'; sandbox",
          "Cache-Control": "private, no-store",
        },
      });
    }

    // Images and PDFs may be shown inline (the drawer preview); everything else is a download.
    const inline = query.get("inline") === "1" && (file.resourceType === "image" || isPdf);

    const headers = new Headers({
      // The type comes from our own record, never from the upstream response or the request.
      "Content-Type": file.mimeType ?? "application/octet-stream",
      "Content-Disposition": contentDisposition(inline ? "inline" : "attachment", fileName),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
      ...(inline && isPdf
        ? // The browser's PDF viewer does not run inside a sandbox, so it may only be framed by this site.
          { "Content-Security-Policy": "default-src 'none'; frame-ancestors 'self'", "X-Frame-Options": "SAMEORIGIN" }
        : // An SVG opened on its own cannot run scripts.
          { "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox" }),
    });
    const length = upstream.headers.get("content-length");
    if (length) headers.set("Content-Length", length);

    return new Response(upstream.body, { status: 200, headers });
  } catch (error) {
    console.error("Downloading the item's file failed:", error);
    return NextResponse.json({ success: false, error: "Something went wrong" }, { status: 500 });
  }
}
