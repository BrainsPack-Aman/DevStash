import { describe, expect, it } from "vitest";

import { buildSidebarFavorites } from "@/lib/sidebar-favorites";
import type { DashboardCollection, FavoriteItem } from "@/types/dashboard";

const type = { name: "Prompt", icon: "Sparkles", color: "#fff" };

function item(id: string, updatedAt: string): FavoriteItem {
  return { id, title: `Item ${id}`, type, updatedAt };
}

function collection(id: string, updatedAt: string, isFavorite = true): DashboardCollection {
  return {
    id,
    name: `Collection ${id}`,
    description: "",
    isFavorite,
    itemCount: 0,
    updatedAt,
    primaryType: null,
    types: [],
  };
}

describe("buildSidebarFavorites", () => {
  it("mixes items and collections, newest first", () => {
    const result = buildSidebarFavorites(
      [collection("c1", "2026-01-02T00:00:00Z"), collection("c2", "2026-01-04T00:00:00Z")],
      [item("i1", "2026-01-03T00:00:00Z"), item("i2", "2026-01-01T00:00:00Z")],
    );
    expect(result.map((entry) => `${entry.kind}:${entry.id}`)).toEqual([
      "collection:c2",
      "item:i1",
      "collection:c1",
      "item:i2",
    ]);
  });

  it("keeps the item type on item entries and leaves it off collections", () => {
    const [first, second] = buildSidebarFavorites(
      [collection("c1", "2026-01-01T00:00:00Z")],
      [item("i1", "2026-01-02T00:00:00Z")],
    );
    expect(first).toMatchObject({ kind: "item", title: "Item i1", type });
    expect(second).toEqual({
      kind: "collection",
      id: "c1",
      title: "Collection c1",
      updatedAt: "2026-01-01T00:00:00Z",
    });
  });

  it("ignores collections that are not favorites", () => {
    const result = buildSidebarFavorites(
      [collection("c1", "2026-01-02T00:00:00Z", false), collection("c2", "2026-01-01T00:00:00Z")],
      [],
    );
    expect(result.map((entry) => entry.id)).toEqual(["c2"]);
  });

  it("cuts the list to the limit after sorting, and defaults to 5", () => {
    const items = Array.from({ length: 4 }, (_, n) => item(`i${n}`, `2026-01-0${n + 1}T00:00:00Z`));
    const collections = Array.from({ length: 4 }, (_, n) => collection(`c${n}`, `2026-02-0${n + 1}T00:00:00Z`));
    expect(buildSidebarFavorites(collections, items)).toHaveLength(5);
    expect(buildSidebarFavorites(collections, items, 2).map((entry) => entry.id)).toEqual(["c3", "c2"]);
    expect(buildSidebarFavorites(collections, items, 0)).toEqual([]);
  });

  it("puts items before collections when the times are equal", () => {
    const same = "2026-01-01T00:00:00Z";
    const result = buildSidebarFavorites([collection("c1", same)], [item("i1", same)]);
    expect(result.map((entry) => entry.kind)).toEqual(["item", "collection"]);
  });

  it("returns an empty list when there are no favorites", () => {
    expect(buildSidebarFavorites([], [])).toEqual([]);
  });
});
