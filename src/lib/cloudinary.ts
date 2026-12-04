import { randomUUID } from "node:crypto";

import { v2 as cloudinary } from "cloudinary";

import { UPLOAD_KINDS, type UploadKind } from "@/lib/file-types";

/**
 * All Cloudinary access lives here: nothing else imports the SDK, and nothing here touches the
 * database or the UI. Server only: it reads the API secret. Every asset is stored with
 * `type: "authenticated"`, so it can be reached only through a signed URL that the download proxy
 * creates for the item's owner.
 */

export type CloudinaryResourceType = "image" | "raw";

let configured = false;

/** True when the three Cloudinary variables are set. */
export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET,
  );
}

function client() {
  if (!isCloudinaryConfigured()) {
    throw new Error("Cloudinary is not configured.");
  }
  if (!configured) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    });
    configured = true;
  }
  return cloudinary;
}

/** `devstash/<folder>/<userId>/`: every upload of one user and kind starts with this. */
export function userUploadPrefix(userId: string, kind: UploadKind): string {
  return `devstash/${UPLOAD_KINDS[kind].folder}/${userId}/`;
}

/**
 * A new, unguessable public ID inside the user's folder. Raw assets keep their extension in the
 * ID (Cloudinary does not add one for them); images get theirs from the `format` on delivery.
 */
export function buildPublicId(userId: string, kind: UploadKind, extension: string): string {
  const id = randomUUID();
  return `${userUploadPrefix(userId, kind)}${id}${kind === "file" ? `.${extension}` : ""}`;
}

/** Which kind a public ID belongs to for this user, or null when it is not theirs. */
export function kindOfPublicId(userId: string, publicId: string): UploadKind | null {
  if (publicId.includes("..")) return null;
  for (const kind of ["image", "file"] as const) {
    const prefix = userUploadPrefix(userId, kind);
    if (publicId.startsWith(prefix) && /^[A-Za-z0-9._-]+$/.test(publicId.slice(prefix.length))) {
      return kind;
    }
  }
  return null;
}

export interface StoredAsset {
  publicId: string;
  secureUrl: string;
  resourceType: CloudinaryResourceType;
  bytes: number;
  /** Extension without the dot: reported by Cloudinary for images, taken from the ID for raw files. */
  format: string | null;
  /** The name the file had when uploaded, kept in the asset's own metadata. */
  originalFilename: string | null;
}

const MAX_FILENAME_LENGTH = 200;

/** A display-safe file name: no path, no control characters, bounded length. */
export function cleanFileName(name: string): string {
  const base = (name.split(/[\\/]/).pop() ?? "").replace(/[\u0000-\u001f\u007f<>:"|?*]/g, "").trim();
  return (base || "file").slice(-MAX_FILENAME_LENGTH);
}

function formatOf(publicId: string, resourceType: CloudinaryResourceType, reported?: string): string | null {
  if (reported) return reported.toLowerCase();
  if (resourceType === "raw") {
    const dot = publicId.lastIndexOf(".");
    return dot === -1 ? null : publicId.slice(dot + 1).toLowerCase();
  }
  return null;
}

function filenameOf(context: unknown): string | null {
  const value = (context as { custom?: { filename?: unknown } } | undefined)?.custom?.filename;
  if (typeof value !== "string") return null;
  try {
    return cleanFileName(decodeURIComponent(value));
  } catch {
    return null;
  }
}

/** Uploads the bytes as a private asset under a freshly generated public ID. */
export async function uploadAsset(options: {
  userId: string;
  kind: UploadKind;
  extension: string;
  fileName: string;
  bytes: Buffer;
}): Promise<StoredAsset> {
  const { userId, kind, extension, fileName, bytes } = options;
  const resourceType = UPLOAD_KINDS[kind].resourceType;
  const publicId = buildPublicId(userId, kind, extension);

  const result = await new Promise<{ public_id: string; secure_url: string; bytes: number; format?: string }>(
    (resolve, reject) => {
      const stream = client().uploader.upload_stream(
        {
          public_id: publicId,
          resource_type: resourceType,
          type: "authenticated",
          overwrite: false,
          unique_filename: false,
          context: { filename: encodeURIComponent(cleanFileName(fileName)) },
        },
        (error, response) => (error || !response ? reject(error ?? new Error("Empty response")) : resolve(response)),
      );
      stream.end(bytes);
    },
  );

  return {
    publicId: result.public_id,
    secureUrl: result.secure_url,
    resourceType,
    bytes: result.bytes,
    format: formatOf(result.public_id, resourceType, result.format ?? (kind === "image" ? extension : undefined)),
    originalFilename: cleanFileName(fileName),
  };
}

/** What Cloudinary itself reports about an uploaded asset, or null when it does not exist. */
export async function getAsset(
  publicId: string,
  resourceType: CloudinaryResourceType,
): Promise<StoredAsset | null> {
  try {
    const asset = await client().api.resource(publicId, { resource_type: resourceType, type: "authenticated" });
    return {
      publicId: asset.public_id,
      secureUrl: asset.secure_url,
      resourceType,
      bytes: asset.bytes,
      format: formatOf(asset.public_id, resourceType, asset.format),
      originalFilename: filenameOf(asset.context),
    };
  } catch (error) {
    if ((error as { http_code?: number }).http_code === 404) return null;
    throw error;
  }
}

/** Deletes an asset. A missing asset counts as deleted; any other failure throws. */
export async function deleteAsset(publicId: string, resourceType: CloudinaryResourceType): Promise<void> {
  const result = await client().uploader.destroy(publicId, {
    resource_type: resourceType,
    type: "authenticated",
    invalidate: true,
  });
  if (result.result !== "ok" && result.result !== "not found") {
    throw new Error(`Cloudinary could not delete the asset (${result.result}).`);
  }
}

/**
 * Deletes every asset a user has uploaded, attached to an item or not (their whole folder for
 * images and for files). Throws when Cloudinary fails, so the caller can stop before the
 * references are lost.
 */
export async function deleteUserAssets(userId: string): Promise<void> {
  for (const kind of ["image", "file"] as const) {
    // One call removes up to 1000 assets and reports `partial` when more are left.
    for (let round = 0; round < 100; round++) {
      const result = await client().api.delete_resources_by_prefix(userUploadPrefix(userId, kind), {
        resource_type: UPLOAD_KINDS[kind].resourceType,
        type: "authenticated",
        invalidate: true,
      });
      if (!result.partial) break;
    }
  }
}

/** A short-lived signed delivery URL, for the server to fetch from. Never sent to the browser. */
export function signedAssetUrl(
  publicId: string,
  resourceType: CloudinaryResourceType,
  format: string | null,
): string {
  return client().url(publicId, {
    resource_type: resourceType,
    type: "authenticated",
    sign_url: true,
    secure: true,
    ...(resourceType === "image" && format ? { format } : {}),
  });
}
