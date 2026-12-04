import { describe, expect, it } from "vitest";

import {
  createFileItemSchema,
  createItemSchema,
  ITEM_LIMITS,
  parseTags,
  tidyContent,
  updateItemSchema,
} from "@/lib/item-schemas";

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

  it.each(["javascript:alert(1)", "data:text/html,<script>alert(1)</script>", "ftp://example.com/file", "file:///etc/passwd"])(
    "refuses %s: only http and https addresses are links",
    (url) => expect(updateItemSchema.safeParse({ ...base, url }).success).toBe(false),
  );

  it("accepts http addresses too", () => {
    expect(updateItemSchema.safeParse({ ...base, url: "http://example.com" }).success).toBe(true);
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
      ["collectionIds", "contentType", "content", "description", "language", "slug", "tags", "title", "url"].sort(),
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

describe("tidyContent", () => {
  it("removes blank lines at the start and whitespace at the end, keeping the first line's indentation", () => {
    expect(tidyContent("\n\nimport x from 'x';\n\nx();\n\n")).toBe("import x from 'x';\n\nx();");
    expect(tidyContent("  \r\n\t\r\n  indented();\n")).toBe("  indented();");
  });

  it("returns null when nothing is left", () => {
    expect(tidyContent("")).toBeNull();
    expect(tidyContent(" \n \n")).toBeNull();
    expect(tidyContent(null)).toBeNull();
    expect(tidyContent(undefined)).toBeNull();
  });
});

describe("createItemSchema content", () => {
  it("stores pasted content without the blank lines around it", () => {
    const parsed = createItemSchema.parse({
      type: "snippet",
      title: "t",
      content: "\nimport jwt from 'jsonwebtoken';\n\nexport const a = 1;\n",
    });
    expect(parsed.content).toBe("import jwt from 'jsonwebtoken';\n\nexport const a = 1;");
  });
});

describe("collectionIds", () => {
  const base = { type: "snippet", title: "T" } as const;

  it("defaults to none when creating", () => {
    expect(createItemSchema.parse(base).collectionIds).toEqual([]);
  });

  it("keeps the chosen collections once each, in the create output", () => {
    const parsed = createItemSchema.parse({ ...base, collectionIds: ["a", "b", "a", " c "] });
    expect(parsed.collectionIds).toEqual(["a", "b", "c"]);
  });

  it("refuses blank ids and more than the limit", () => {
    expect(createItemSchema.safeParse({ ...base, collectionIds: [""] }).success).toBe(false);
    const many = Array.from({ length: ITEM_LIMITS.collections + 1 }, (_, i) => `c${i}`);
    expect(createItemSchema.safeParse({ ...base, collectionIds: many }).success).toBe(false);
  });

  it("is optional when updating, so leaving it out is not the same as an empty list", () => {
    const fields = { title: "T" };
    expect(updateItemSchema.parse(fields).collectionIds).toBeUndefined();
    expect(updateItemSchema.parse({ ...fields, collectionIds: [] }).collectionIds).toEqual([]);
  });

  it("is accepted for file items", () => {
    const parsed = createFileItemSchema.parse({ kind: "file", publicId: "p", title: "T", collectionIds: ["a"] });
    expect(parsed.collectionIds).toEqual(["a"]);
  });
});
