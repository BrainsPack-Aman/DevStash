import { describe, expect, it } from "vitest";

import { findHomeImage } from "@/lib/home-images";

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
