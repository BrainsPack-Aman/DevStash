/**
 * Which uploads DevStash accepts. Pure data and checks with no server imports, so the upload
 * component (browser) and the upload route (server) apply exactly the same rules.
 */

export type UploadKind = "image" | "file";

export interface UploadKindConfig {
  /** Largest upload in bytes. */
  maxBytes: number;
  /** Allowed extensions (lowercase, no dot) and the MIME type the server stores for each. */
  extensions: Record<string, string>;
  /** MIME types a browser may report for this kind (it may also report none). */
  mimeTypes: readonly string[];
  /** Cloudinary resource type. */
  resourceType: "image" | "raw";
  /** Folder under `devstash/`. */
  folder: string;
}

export const UPLOAD_KINDS: Record<UploadKind, UploadKindConfig> = {
  image: {
    maxBytes: 5 * 1024 * 1024,
    extensions: {
      png: "image/png",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      gif: "image/gif",
      webp: "image/webp",
      svg: "image/svg+xml",
    },
    mimeTypes: ["image/png", "image/jpeg", "image/gif", "image/webp", "image/svg+xml"],
    resourceType: "image",
    folder: "images",
  },
  file: {
    maxBytes: 10 * 1024 * 1024,
    extensions: {
      pdf: "application/pdf",
      txt: "text/plain",
      md: "text/markdown",
      json: "application/json",
      yaml: "application/x-yaml",
      yml: "application/x-yaml",
      xml: "application/xml",
      csv: "text/csv",
      toml: "application/toml",
      ini: "text/plain",
    },
    mimeTypes: [
      "application/pdf",
      "text/plain",
      "text/markdown",
      "application/json",
      "application/x-yaml",
      "text/yaml",
      "application/xml",
      "text/xml",
      "text/csv",
      "application/toml",
    ],
    resourceType: "raw",
    folder: "files",
  },
};

/** Browsers report these when they do not know a file's type (yaml, toml, md and ini often). */
const UNKNOWN_MIME_TYPES = new Set(["", "application/octet-stream"]);

/** The extension of a file name, lowercase and without the dot; "" when there is none. */
export function getExtension(fileName: string): string {
  const base = fileName.split(/[\\/]/).pop() ?? "";
  const dot = base.lastIndexOf(".");
  return dot > 0 && dot < base.length - 1 ? base.slice(dot + 1).toLowerCase() : "";
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace(/\.0$/, "")} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, "")} MB`;
}

export function allowedExtensions(kind: UploadKind): string[] {
  return Object.keys(UPLOAD_KINDS[kind].extensions);
}

export type FileCheck =
  | { ok: true; extension: string; mimeType: string }
  | { ok: false; error: string };

/**
 * Checks a file's name, size and reported MIME type against the rules of `kind`. The stored MIME
 * type comes from the extension, never from the client. This is the cheap pre-check; the server
 * also looks at the file's actual bytes (`file-sniff.ts`).
 */
export function checkFile(
  kind: UploadKind,
  file: { name: string; size: number; type: string },
): FileCheck {
  const config = UPLOAD_KINDS[kind];
  const extension = getExtension(file.name);
  const mimeType = config.extensions[extension];

  if (!mimeType) {
    const list = allowedExtensions(kind).map((ext) => `.${ext}`).join(", ");
    return { ok: false, error: `This type is not allowed. Use ${list}.` };
  }
  if (file.size === 0) return { ok: false, error: "This file is empty." };
  if (file.size > config.maxBytes) {
    return { ok: false, error: `This file is too large. The limit is ${formatBytes(config.maxBytes)}.` };
  }

  const reported = file.type.split(";")[0].trim().toLowerCase();
  if (!UNKNOWN_MIME_TYPES.has(reported) && !config.mimeTypes.includes(reported)) {
    return { ok: false, error: "The file's type does not match its extension." };
  }
  return { ok: true, extension, mimeType };
}

/** What `/api/upload` returns after storing a file. Nothing here is a secret or a delivery URL. */
export interface UploadedFile {
  kind: UploadKind;
  publicId: string;
  fileName: string;
  fileSize: number;
  format: string;
  mimeType: string;
}

export type UploadResponse =
  | { success: true; data: UploadedFile }
  | { success: false; error: string };
