import { describe, expect, it } from "vitest";

import {
  COLLECTION_LIMITS,
  collectionItemIdsSchema,
  createCollectionSchema,
  MAX_COLLECTION_ITEM_IDS,
  updateCollectionSchema,
} from "./collection-schemas";

describe("createCollectionSchema", () => {
  it("trims the name and keeps a description", () => {
    expect(createCollectionSchema.parse({ name: "  React  ", description: " Hooks " })).toEqual({
      name: "React",
      description: "Hooks",
      itemIds: [],
    });
  });

  it("turns a blank or missing description into null", () => {
    expect(createCollectionSchema.parse({ name: "A", description: "  " }).description).toBeNull();
    expect(createCollectionSchema.parse({ name: "A" }).description).toBeNull();
  });

  it("requires a name", () => {
    expect(createCollectionSchema.safeParse({ name: "   " }).success).toBe(false);
  });

  it("enforces the length limits", () => {
    expect(createCollectionSchema.safeParse({ name: "a".repeat(COLLECTION_LIMITS.name + 1) }).success).toBe(false);
    expect(
      createCollectionSchema.safeParse({ name: "A", description: "a".repeat(COLLECTION_LIMITS.description + 1) }).success,
    ).toBe(false);
  });
});

describe("item ids", () => {
  it("defaults to none and removes duplicates when creating", () => {
    expect(createCollectionSchema.parse({ name: "A" }).itemIds).toEqual([]);
    expect(createCollectionSchema.parse({ name: "A", itemIds: ["a", "b", "a"] }).itemIds).toEqual(["a", "b"]);
  });

  it("caps how many items one request may carry", () => {
    const ids = Array.from({ length: MAX_COLLECTION_ITEM_IDS + 1 }, (_, i) => `i${i}`);
    expect(createCollectionSchema.safeParse({ name: "A", itemIds: ids }).success).toBe(false);
  });

  it("rejects blank ids", () => {
    expect(createCollectionSchema.safeParse({ name: "A", itemIds: [""] }).success).toBe(false);
  });

  it("requires at least one id when adding to an existing collection", () => {
    expect(collectionItemIdsSchema.safeParse([]).success).toBe(false);
    expect(collectionItemIdsSchema.parse(["a", "a"])).toEqual(["a"]);
  });

  it("is not part of editing a collection", () => {
    expect(updateCollectionSchema.parse({ name: "A", itemIds: ["a"] })).toEqual({ name: "A", description: null });
  });
});
