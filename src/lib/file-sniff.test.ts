import { describe, expect, it } from "vitest";

import { sniffContent } from "@/lib/file-sniff";

const text = (value: string) => new TextEncoder().encode(value);
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);

describe("sniffContent images", () => {
  it("accepts real image signatures", () => {
    expect(sniffContent("image", "png", png)).toBeNull();
    expect(sniffContent("image", "jpg", new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBeNull();
    expect(sniffContent("image", "gif", text("GIF89a...."))).toBeNull();
    expect(sniffContent("image", "webp", text("RIFF1234WEBPVP8 "))).toBeNull();
  });
  it("rejects content that does not match the extension", () => {
    expect(sniffContent("image", "png", text("<html></html>"))).not.toBeNull();
    expect(sniffContent("image", "jpeg", png)).not.toBeNull();
    expect(sniffContent("image", "gif", png)).not.toBeNull();
  });
  it("accepts a plain SVG", () => {
    expect(sniffContent("image", "svg", text('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>'))).toBeNull();
  });
  it("rejects an SVG with scripts or handlers", () => {
    expect(sniffContent("image", "svg", text("<svg><script>alert(1)</script></svg>"))).not.toBeNull();
    expect(sniffContent("image", "svg", text('<svg onload="x()"></svg>'))).not.toBeNull();
    expect(sniffContent("image", "svg", text('<svg><a href="javascript:x()"/></svg>'))).not.toBeNull();
    expect(sniffContent("image", "svg", text("<svg><foreignObject/></svg>"))).not.toBeNull();
  });
  it("rejects an SVG that is really something else", () => {
    expect(sniffContent("image", "svg", text("<html><svg></svg></html>"))).not.toBeNull();
  });
});

describe("sniffContent files", () => {
  it("checks the PDF header", () => {
    expect(sniffContent("file", "pdf", text("%PDF-1.7\n"))).toBeNull();
    expect(sniffContent("file", "pdf", text("hello"))).not.toBeNull();
  });
  it("accepts UTF-8 text and rejects binary", () => {
    expect(sniffContent("file", "txt", text("héllo"))).toBeNull();
    expect(sniffContent("file", "csv", new Uint8Array([0x61, 0x00, 0x62]))).not.toBeNull();
    expect(sniffContent("file", "md", new Uint8Array([0xff, 0xfe, 0xfd]))).not.toBeNull();
  });
  it("requires valid JSON for .json", () => {
    expect(sniffContent("file", "json", text('{"a":1}'))).toBeNull();
    expect(sniffContent("file", "json", text("{nope"))).not.toBeNull();
  });
});
