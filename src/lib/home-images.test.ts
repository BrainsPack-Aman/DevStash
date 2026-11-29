import { describe, expect, it } from "vitest";

import { findHomeImage, isThemedSvg } from "@/lib/home-images";

const folder = (...files: string[]) => (file: string) => files.includes(file);

describe("findHomeImage", () => {
  it("returns the URL of the slot's file", () => {
    expect(findHomeImage("hero", folder("hero.png"))).toBe("/home/hero.png");
  });

  it("prefers SVG, then WebP, then PNG", () => {
    expect(findHomeImage("hero", folder("hero.png", "hero.webp"))).toBe("/home/hero.webp");
    expect(findHomeImage("hero", folder("hero.webp", "hero.svg"))).toBe("/home/hero.svg");
  });

  it("returns null when the slot has no file", () => {
    expect(findHomeImage("hero", folder("closing.png", "hero.jpg"))).toBeNull();
  });
});

describe("isThemedSvg", () => {
  it("accepts an SVG marked on its root tag", () => {
    expect(isThemedSvg('<svg viewBox="0 0 1 1" data-themed="true"></svg>')).toBe(true);
  });

  it("rejects an SVG without the mark", () => {
    expect(isThemedSvg('<svg viewBox="0 0 1 1"></svg>')).toBe(false);
  });

  it("ignores the mark anywhere but the root tag", () => {
    expect(isThemedSvg('<svg><g data-themed="true"/></svg>')).toBe(false);
    expect(isThemedSvg('<svg data-themed-later="true"></svg>')).toBe(false);
  });
});
