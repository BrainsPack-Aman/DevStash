import { describe, expect, it } from "vitest";

import { checkFile, formatBytes, getExtension } from "@/lib/file-types";

const MB = 1024 * 1024;

describe("getExtension", () => {
  it("lowercases and ignores paths", () => {
    expect(getExtension("Report.PDF")).toBe("pdf");
    expect(getExtension("C:\\a\\b\\notes.md")).toBe("md");
    expect(getExtension("archive.tar.gz")).toBe("gz");
  });
  it("is empty without an extension", () => {
    expect(getExtension("README")).toBe("");
    expect(getExtension(".env")).toBe("");
    expect(getExtension("trailing.")).toBe("");
  });
});

describe("checkFile", () => {
  it("accepts an allowed file and derives the MIME type from the extension", () => {
    expect(checkFile("file", { name: "a.yml", size: 10, type: "" })).toEqual({
      ok: true,
      extension: "yml",
      mimeType: "application/x-yaml",
    });
    expect(checkFile("image", { name: "a.JPG", size: 10, type: "image/jpeg" })).toMatchObject({ ok: true, mimeType: "image/jpeg" });
  });
  it("accepts an unknown browser type such as octet-stream", () => {
    expect(checkFile("file", { name: "a.toml", size: 10, type: "application/octet-stream" }).ok).toBe(true);
  });
  it("rejects a disallowed extension, including one of the other kind", () => {
    expect(checkFile("file", { name: "a.exe", size: 10, type: "" }).ok).toBe(false);
    expect(checkFile("file", { name: "a.png", size: 10, type: "image/png" }).ok).toBe(false);
    expect(checkFile("image", { name: "a.pdf", size: 10, type: "" }).ok).toBe(false);
  });
  it("rejects a reported type that does not fit the kind", () => {
    expect(checkFile("image", { name: "a.png", size: 10, type: "text/html" }).ok).toBe(false);
  });
  it("enforces the size limits: 5 MB for images, 10 MB for files", () => {
    expect(checkFile("image", { name: "a.png", size: 5 * MB, type: "image/png" }).ok).toBe(true);
    expect(checkFile("image", { name: "a.png", size: 5 * MB + 1, type: "image/png" }).ok).toBe(false);
    expect(checkFile("file", { name: "a.pdf", size: 10 * MB, type: "application/pdf" }).ok).toBe(true);
    expect(checkFile("file", { name: "a.pdf", size: 10 * MB + 1, type: "application/pdf" }).ok).toBe(false);
  });
  it("rejects an empty file", () => {
    expect(checkFile("file", { name: "a.txt", size: 0, type: "text/plain" }).ok).toBe(false);
  });
});

describe("formatBytes", () => {
  it("formats bytes, KB and MB", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(5 * MB)).toBe("5 MB");
  });
});
