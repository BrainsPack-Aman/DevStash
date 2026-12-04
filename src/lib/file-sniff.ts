import type { UploadKind } from "@/lib/file-types";

/** Whether the first bytes of `bytes` equal `signature` at `offset`. */
function startsWith(bytes: Uint8Array, signature: number[], offset = 0): boolean {
  return signature.every((value, index) => bytes[offset + index] === value);
}

const ascii = (bytes: Uint8Array, start: number, end: number) =>
  String.fromCharCode(...bytes.slice(start, end));

/** Patterns that make an SVG able to run code or load other content. */
const UNSAFE_SVG = [
  /<script/i,
  /<foreignObject/i,
  /<iframe/i,
  /<embed/i,
  /<object/i,
  /\son[a-z]+\s*=/i,
  /javascript:/i,
  /data:text\/html/i,
  /<!ENTITY/i,
];

function decodeUtf8(bytes: Uint8Array): string | null {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

/**
 * Checks that a file's actual bytes match its extension, whatever the client claimed. Returns an
 * error message, or null when the content is fine. Images need the right magic bytes; an SVG must
 * be a plain, script-free document; a PDF needs its header; every other allowed file is text, so
 * it must be valid UTF-8 without NUL bytes (and JSON must parse).
 */
export function sniffContent(kind: UploadKind, extension: string, bytes: Uint8Array): string | null {
  if (kind === "image") {
    switch (extension) {
      case "png":
        return startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) ? null : "This is not a valid PNG image.";
      case "jpg":
      case "jpeg":
        return startsWith(bytes, [0xff, 0xd8, 0xff]) ? null : "This is not a valid JPEG image.";
      case "gif":
        return ["GIF87a", "GIF89a"].includes(ascii(bytes, 0, 6)) ? null : "This is not a valid GIF image.";
      case "webp":
        return ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP" ? null : "This is not a valid WebP image.";
      case "svg": {
        const text = decodeUtf8(bytes);
        if (text === null) return "This is not a valid SVG image.";
        const body = text.replace(/^﻿/, "").trimStart();
        if (!/^(<\?xml[\s\S]*?\?>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE svg[^>]*>\s*)?<svg[\s>]/i.test(body)) {
          return "This is not a valid SVG image.";
        }
        return UNSAFE_SVG.some((pattern) => pattern.test(text))
          ? "This SVG contains scripts or embedded content and cannot be uploaded."
          : null;
      }
      default:
        return "This type is not allowed.";
    }
  }

  if (extension === "pdf") {
    return ascii(bytes, 0, 5) === "%PDF-" ? null : "This is not a valid PDF file.";
  }

  if (bytes.includes(0)) return "This does not look like a text file.";
  const text = decodeUtf8(bytes);
  if (text === null) return "This file is not valid UTF-8 text.";
  if (extension === "json") {
    try {
      JSON.parse(text);
    } catch {
      return "This is not valid JSON.";
    }
  }
  return null;
}
