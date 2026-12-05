import { beforeEach, describe, expect, it, vi } from "vitest";

const { prisma } = vi.hoisted(() => {
  const prisma = {
    collection: { create: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    itemType: { findMany: vi.fn() },
    $queryRaw: vi.fn(),
    item: { findMany: vi.fn() },
    itemCollection: { createMany: vi.fn(), deleteMany: vi.fn() },
    $transaction: vi.fn(),
  };
  prisma.$transaction.mockImplementation((run: (tx: typeof prisma) => unknown) => run(prisma));
  return { prisma };
});
vi.mock("@/lib/prisma", () => ({ prisma }));

import {
  addItemsToCollection,
  createCollection,
  getFavoriteCollections,
  isCollectionNameTaken,
  listItemOptions,
  removeItemFromCollection,
  setCollectionFavorite,
} from "./collections";

beforeEach(() => {
  vi.clearAllMocks();
  prisma.$transaction.mockImplementation((run: (tx: typeof prisma) => unknown) => run(prisma));
});

describe("createCollection", () => {
  const row = {
    id: "c1",
    name: "React",
    description: null,
    isFavorite: false,
    updatedAt: new Date("2026-01-01T00:00:00Z"),
  };

  it("saves the collection for the given user and returns an empty dashboard collection", async () => {
    prisma.collection.create.mockResolvedValue(row);

    const result = await createCollection("u1", { name: "React", description: null });

    expect(prisma.item.findMany).not.toHaveBeenCalled();
    expect(prisma.collection.create).toHaveBeenCalledWith({
      data: { userId: "u1", name: "React", description: null },
    });
    expect(result).toMatchObject({ id: "c1", description: "", itemCount: 0, types: [], primaryType: null });
  });

  it("links only the chosen items the user owns", async () => {
    prisma.item.findMany.mockResolvedValue([{ id: "i1" }]);
    prisma.collection.create.mockResolvedValue(row);

    const result = await createCollection("u1", { name: "React", description: null, itemIds: ["i1", "foreign"] });

    expect(prisma.item.findMany).toHaveBeenCalledWith({
      where: { userId: "u1", id: { in: ["i1", "foreign"] } },
      select: { id: true },
    });
    expect(prisma.collection.create).toHaveBeenCalledWith({
      data: { userId: "u1", name: "React", description: null, items: { create: [{ itemId: "i1" }] } },
    });
    expect(result.itemCount).toBe(1);
  });
});

describe("addItemsToCollection", () => {
  it("returns null for a collection that is not the user's, adding nothing", async () => {
    prisma.collection.findFirst.mockResolvedValue(null);
    expect(await addItemsToCollection("u1", "c9", ["i1"])).toBeNull();
    expect(prisma.itemCollection.createMany).not.toHaveBeenCalled();
  });

  it("links the owned items, skipping ones already in the collection", async () => {
    prisma.collection.findFirst.mockResolvedValue({ id: "c1" });
    prisma.item.findMany.mockResolvedValue([{ id: "i1" }, { id: "i2" }]);
    prisma.itemCollection.createMany.mockResolvedValue({ count: 1 });

    expect(await addItemsToCollection("u1", "c1", ["i1", "i2", "foreign"])).toBe(1);
    expect(prisma.itemCollection.createMany).toHaveBeenCalledWith({
      data: [
        { itemId: "i1", collectionId: "c1" },
        { itemId: "i2", collectionId: "c1" },
      ],
      skipDuplicates: true,
    });
    expect(prisma.collection.update).toHaveBeenCalled();
  });

  it("leaves the collection alone when nothing new was added", async () => {
    prisma.collection.findFirst.mockResolvedValue({ id: "c1" });
    prisma.item.findMany.mockResolvedValue([]);
    prisma.itemCollection.createMany.mockResolvedValue({ count: 0 });

    expect(await addItemsToCollection("u1", "c1", ["foreign"])).toBe(0);
    expect(prisma.collection.update).not.toHaveBeenCalled();
  });
});

describe("removeItemFromCollection", () => {
  it("returns false for a collection that is not the user's, removing nothing", async () => {
    prisma.collection.findFirst.mockResolvedValue(null);
    expect(await removeItemFromCollection("u1", "c9", "i1")).toBe(false);
    expect(prisma.itemCollection.deleteMany).not.toHaveBeenCalled();
  });

  it("deletes only the link, never the item", async () => {
    prisma.collection.findFirst.mockResolvedValue({ id: "c1" });
    expect(await removeItemFromCollection("u1", "c1", "i1")).toBe(true);
    expect(prisma.itemCollection.deleteMany).toHaveBeenCalledWith({ where: { collectionId: "c1", itemId: "i1" } });
  });
});

describe("listItemOptions", () => {
  it("lists the user's items with their type", async () => {
    prisma.item.findMany.mockResolvedValue([
      { id: "i1", title: "Hook", itemType: { name: "snippet", icon: "Code", color: "#fff" } },
    ]);
    expect(await listItemOptions("u1")).toEqual([
      { id: "i1", title: "Hook", type: { name: "snippet", icon: "Code", color: "#fff" } },
    ]);
    expect(prisma.item.findMany.mock.calls[0][0].where).toEqual({ userId: "u1" });
  });

  it("with a collection, lists only items not in it", async () => {
    prisma.collection.findFirst.mockResolvedValue({ id: "c1" });
    prisma.item.findMany.mockResolvedValue([]);
    await listItemOptions("u1", "c1");
    expect(prisma.item.findMany.mock.calls[0][0].where).toEqual({
      userId: "u1",
      collections: { none: { collectionId: "c1" } },
    });
  });

  it("returns null for a collection that is not the user's", async () => {
    prisma.collection.findFirst.mockResolvedValue(null);
    expect(await listItemOptions("u1", "c9")).toBeNull();
    expect(prisma.item.findMany).not.toHaveBeenCalled();
  });
});

describe("getFavoriteCollections", () => {
  it("asks only for the user's favorite collections, most recently updated first", async () => {
    prisma.collection.findMany.mockResolvedValue([]);

    expect(await getFavoriteCollections("u1")).toEqual([]);
    expect(prisma.collection.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { isFavorite: true, userId: "u1" }, orderBy: { updatedAt: "desc" } }),
    );
  });

  it("returns the collection with its item count", async () => {
    prisma.collection.findMany.mockResolvedValue([
      {
        id: "c1",
        name: "React",
        description: null,
        isFavorite: true,
        updatedAt: new Date("2026-01-01T00:00:00Z"),
        defaultType: null,
      },
    ]);
    prisma.$queryRaw.mockResolvedValue([{ collectionId: "c1", itemTypeId: "t1", count: 2 }]);
    prisma.itemType.findMany.mockResolvedValue([{ id: "t1", name: "snippet", icon: "Code", color: "#fff" }]);

    const [collection] = await getFavoriteCollections("u1");
    expect(collection).toMatchObject({ id: "c1", isFavorite: true, itemCount: 2 });
  });
});

describe("setCollectionFavorite", () => {
  it("updates only the user's own collection and reports success", async () => {
    prisma.collection.updateMany.mockResolvedValue({ count: 1 });
    expect(await setCollectionFavorite("u1", "c1", true)).toBe(true);
    expect(prisma.collection.updateMany).toHaveBeenCalledWith({
      where: { id: "c1", userId: "u1" },
      data: { isFavorite: true },
    });
  });

  it("returns false when nothing matched (missing or someone else's collection)", async () => {
    prisma.collection.updateMany.mockResolvedValue({ count: 0 });
    expect(await setCollectionFavorite("u2", "c1", false)).toBe(false);
  });
});

describe("isCollectionNameTaken", () => {
  it("looks for the name of this user only, ignoring case", async () => {
    prisma.collection.findFirst.mockResolvedValue({ id: "c1" });
    expect(await isCollectionNameTaken("u1", " react ")).toBe(true);
    expect(prisma.collection.findFirst).toHaveBeenCalledWith({
      where: { userId: "u1", name: { equals: "react", mode: "insensitive" } },
      select: { id: true },
    });
  });

  it("leaves out the collection being renamed", async () => {
    prisma.collection.findFirst.mockResolvedValue(null);
    expect(await isCollectionNameTaken("u1", "React", "c1")).toBe(false);
    expect(prisma.collection.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ id: { not: "c1" } }) }),
    );
  });
});
