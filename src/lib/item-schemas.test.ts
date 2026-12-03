import { describe, expect, it } from "vitest";

import { createItemSchema, parseTags, updateItemSchema } from "@/lib/item-schemas";

const base = { title: "Hook", description: null, content: null, url: null, language: null, tags: [] };

describe("updateItemSchema", () => {
  it("trims the title and turns blank optional text into null", () => {
    const parsed = updateItemSchema.parse({ ...base, title: "  Hook  ", description: "  ", language: "" });
    expect(parsed.title).toBe("Hook");
    expect(parsed.description).toBeNull();
    expect(parsed.language).toBeNull();
  });

  it("rejects an empty title", () => {
    expect(updateItemSchema.safeParse({ ...base, title: "   " }).success).toBe(false);
  });

  it("accepts a valid URL and rejects an invalid one", () => {
    expect(updateItemSchema.safeParse({ ...base, url: "https://example.com/a" }).success).toBe(true);
    expect(updateItemSchema.safeParse({ ...base, url: "not a url" }).success).toBe(false);
  });

  it("treats a blank URL as none", () => {
    expect(updateItemSchema.parse({ ...base, url: "  " }).url).toBeNull();
  });

  it("keeps content as typed and drops tag duplicates and blanks", () => {
    const parsed = updateItemSchema.parse({ ...base, content: "  a\nb ", tags: [" x ", "x", "y"] });
    expect(parsed.content).toBe("  a\nb ");
    expect(parsed.tags).toEqual(["x", "y"]);
    expect(updateItemSchema.safeParse({ ...base, tags: ["  "] }).success).toBe(false);
  });
});

describe("parseTags", () => {
  it("splits on commas, trims and skips empty entries", () => {
    expect(parseTags(" react, hooks ,, ")).toEqual(["react", "hooks"]);
    expect(parseTags("")).toEqual([]);
  });
});

describe("createItemSchema", () => {
  const input = { type: "snippet" as const, title: " Hook ", description: "", content: "x", language: "ts", url: "", tags: ["a"] };

  it("outputs only the item columns and the type's slug, never the form's type", () => {
    const parsed = createItemSchema.parse(input);
    expect(Object.keys(parsed).sort()).toEqual(
      ["contentType", "content", "description", "language", "slug", "tags", "title", "url"].sort(),
    );
    expect(parsed).toMatchObject({ slug: "snippets", contentType: "TEXT", title: "Hook", language: "ts", url: null });
  });

  it("drops fields the type does not use", () => {
    expect(createItemSchema.parse({ ...input, type: "note", url: "https://example.com" })).toMatchObject({
      language: null,
      url: null,
    });
    expect(createItemSchema.parse({ ...input, type: "link", url: "https://example.com" })).toMatchObject({
      contentType: "URL",
      content: null,
      language: null,
    });
  });

  it("requires a URL for a link", () => {
    expect(createItemSchema.safeParse({ ...input, type: "link", url: "" }).success).toBe(false);
  });
});
