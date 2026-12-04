import { NextResponse } from "next/server";

import { auth } from "@/auth";
import { deleteAsset, isCloudinaryConfigured, kindOfPublicId, uploadAsset } from "@/lib/cloudinary";
import { isFilePublicIdUsed } from "@/lib/db/items";
import { sniffContent } from "@/lib/file-sniff";
import { checkFile, type UploadKind, type UploadResponse, UPLOAD_KINDS } from "@/lib/file-types";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";

function fail(error: string, status: number) {
  return NextResponse.json<UploadResponse>({ success: false, error }, { status });
}

function isKind(value: unknown): value is UploadKind {
  return value === "image" || value === "file";
}

/**
 * Stores one file in Cloudinary for the signed-in user. The browser sends the bytes (never a URL
 * or a public ID); the server decides the name, folder, resource type and MIME type, and checks
 * the actual content. The response carries the new public ID so the item form can attach it.
 */
export async function POST(request: Request) {
  const userId = (await auth())?.user?.id;
  if (!userId) return fail("Your session has expired. Sign in again.", 401);

  const limit = await checkRateLimit("upload", getClientIp(request.headers), userId);
  if (!limit.success) return rateLimitResponse(limit.reset);

  if (!isCloudinaryConfigured()) return fail("File uploads are not available right now.", 503);

  // Refuse an oversized body before reading it (the form adds a little overhead to the file).
  // The length must be declared: without it (a chunked body) formData() would buffer
  // whatever arrives, however large. The server enforces that the body matches the header.
  const header = request.headers.get("content-length");
  const declared = header === null || header.trim() === "" ? Number.NaN : Number(header);
  if (!Number.isInteger(declared) || declared < 0) return fail("The upload must declare its size.", 411);
  const largest = Math.max(...Object.values(UPLOAD_KINDS).map((config) => config.maxBytes));
  if (declared > largest + 64 * 1024) return fail("This file is too large.", 413);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("The upload could not be read.", 400);
  }

  const kind = form.get("kind");
  const file = form.get("file");
  if (!isKind(kind) || !(file instanceof File)) return fail("Choose a file to upload.", 400);

  const check = checkFile(kind, file);
  if (!check.ok) return fail(check.error, 400);

  const bytes = new Uint8Array(await file.arrayBuffer());
  // The stream may be longer than the declared size, so the real length is checked again.
  if (bytes.byteLength > UPLOAD_KINDS[kind].maxBytes) return fail("This file is too large.", 413);

  const contentError = sniffContent(kind, check.extension, bytes);
  if (contentError) return fail(contentError, 400);

  try {
    const asset = await uploadAsset({
      userId,
      kind,
      extension: check.extension,
      fileName: file.name,
      bytes: Buffer.from(bytes),
    });
    return NextResponse.json<UploadResponse>({
      success: true,
      data: {
        kind,
        publicId: asset.publicId,
        fileName: asset.originalFilename ?? "file",
        fileSize: asset.bytes,
        format: check.extension,
        mimeType: check.mimeType,
      },
    });
  } catch (error) {
    console.error("Uploading to Cloudinary failed:", error);
    return fail("The upload failed. Please try again.", 502);
  }
}

/**
 * Removes an upload that was never attached to an item (the user took it out of the form). Only
 * the owner's own folder is accepted, and an asset that an item uses is refused.
 */
export async function DELETE(request: Request) {
  const userId = (await auth())?.user?.id;
  if (!userId) return fail("Your session has expired. Sign in again.", 401);

  const body = (await request.json().catch(() => null)) as { publicId?: unknown } | null;
  const publicId = typeof body?.publicId === "string" ? body.publicId : "";
  const kind = kindOfPublicId(userId, publicId);
  if (!kind) return fail("File not found.", 404);

  try {
    if (await isFilePublicIdUsed(publicId)) return fail("This file belongs to an item.", 409);
    await deleteAsset(publicId, UPLOAD_KINDS[kind].resourceType);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Removing an unattached upload failed:", error);
    return fail("The file could not be removed.", 502);
  }
}
