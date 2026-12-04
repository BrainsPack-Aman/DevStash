import { describe, expect, it } from "vitest";

import { COLLECTION_LIMITS, createCollectionSchema } from "./collection-schemas";

describe("createCollectionSchema", () => {
  it("trims the name and keeps a description", () => {
    expect(createCollectionSchema.parse({ name: "  React  ", description: " Hooks " })).toEqual({
      name: "React",
      description: "Hooks",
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
