import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  CONTENT_PREVIEW_CHARS,
  createItem,
  updateItem,
  getItemById,
  getFavoriteItems,
  getItemFile,
  getItemsByType,
  getPinnedItems,
  ITEM_LIST_LIMIT,
  setItemFavorite,
} from "@/lib/db/items";

// A stand-in for the database: `$transaction` runs its callback against `tx`. Built with
// `vi.hoisted` because `vi.mock` runs before the rest of the file.
const { tx, prisma } = vi.hoisted(() => {
  const tx = {
    item: { create: vi.fn(), findFirst: vi.fn(), update: vi.fn() },
    collection: { findMany: vi.fn() },
    aiDraft: { updateMany: vi.fn() },
    user: { update: vi.fn() },
  };
  const prisma = {
    itemType: { findFirst: vi.fn() },
    item: { findFirst: vi.fn(), findMany: vi.fn(), count: vi.fn(), updateMany: vi.fn() },
    user: { findUnique: vi.fn() },
    // The second argument (the timeouts) is only inspected by a test, so it is not named here.
    $transaction: vi.fn((...args: [run: (client: typeof tx) => unknown, options?: unknown]) => args[0](tx)),
  };
  return { tx, prisma };
});
vi.mock("@/lib/prisma", () => ({ prisma }));

const data = {
  slug: "snippets",
  contentType: "TEXT" as const,
  title: "Hook",
  description: null,
  content: "x",
  url: null,
  language: "ts",
  tags: ["react"],
};

const row = {
  id: "item-1",
  title: "Hook",
  description: null,
  contentType: "TEXT",
  content: "x",
  language: "ts",
  url: null,
  isFavorite: false,
  isPinned: false,
  createdAt: new Date("2026-12-03"),
  updatedAt: new Date("2026-12-03"),
  fileName: null,
  fileSize: null,
  fileFormat: null,
  fileMimeType: null,
  fileResourceType: null,
  itemType: { name: "Snippet", icon: "Code", color: "#3b82f6" },
  tags: [{ tag: { name: "react" } }],
  collections: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  prisma.itemType.findFirst.mockResolvedValue({ id: "type-1" });
  tx.item.create.mockResolvedValue(row);
  prisma.user.findUnique.mockResolvedValue({ isPro: false });
});

describe("createItem", () => {
  it("creates the item for the user under the system type, linking its tags", async () => {
    const item = await createItem("u1", data);

    expect(item).toMatchObject({ id: "item-1", title: "Hook", tags: ["react"] });
    expect(tx.item.create.mock.calls[0][0].data).toMatchObject({
      userId: "u1",
      itemTypeId: "type-1",
      title: "Hook",
      tags: { create: [{ tag: { connectOrCreate: { where: { userId_name: { userId: "u1", name: "react" } } } } }] },
    });
    // No `slug` or `tags` column leaks into the row.
    expect(tx.item.create.mock.calls[0][0].data).not.toHaveProperty("slug");
  });

  it("returns null without writing when the item type does not exist", async () => {
    prisma.itemType.findFirst.mockResolvedValue(null);
    expect(await createItem("u1", data)).toBeNull();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("does not touch credits without a draft", async () => {
    await createItem("u1", data);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
    expect(tx.aiDraft.updateMany).not.toHaveBeenCalled();
    expect(tx.user.update).not.toHaveBeenCalled();
  });

  it("gives the transaction more time than the 5 second default", async () => {
    await createItem("u1", data);
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), { maxWait: 10_000, timeout: 30_000 });
  });

  it("uses up exactly one credit when the user's open draft is claimed", async () => {
    tx.aiDraft.updateMany.mockResolvedValue({ count: 1 });

    await createItem("u1", data, "draft-1");

    expect(tx.aiDraft.updateMany).toHaveBeenCalledWith({
      where: { id: "draft-1", userId: "u1", itemId: null },
      data: { itemId: "item-1" },
    });
    expect(tx.user.update).toHaveBeenCalledTimes(1);
    expect(tx.user.update).toHaveBeenCalledWith({ where: { id: "u1" }, data: { aiCreditsUsed: { increment: 1 } } });
  });

  it("charges nothing for a draft that is used, unknown or someone else's", async () => {
    tx.aiDraft.updateMany.mockResolvedValue({ count: 0 });

    const item = await createItem("u1", data, "draft-of-someone-else");

    expect(item).toMatchObject({ id: "item-1" });
    expect(tx.user.update).not.toHaveBeenCalled();
  });

  it("does not charge a paid user", async () => {
    tx.aiDraft.updateMany.mockResolvedValue({ count: 1 });
    prisma.user.findUnique.mockResolvedValue({ isPro: true });

    await createItem("u1", data, "draft-1");

    expect(tx.aiDraft.updateMany).toHaveBeenCalled();
    expect(tx.user.update).not.toHaveBeenCalled();
  });
});

describe("getItemFile", () => {
  it("queries by item and owner and returns the stored reference", async () => {
    prisma.item.findFirst.mockResolvedValue({
      filePublicId: "devstash/files/u1/a.pdf",
      fileResourceType: "raw",
      fileFormat: "pdf",
      fileMimeType: "application/pdf",
      fileName: "a.pdf",
    });

    expect(await getItemFile("u1", "i1")).toEqual({
      publicId: "devstash/files/u1/a.pdf",
      resourceType: "raw",
      format: "pdf",
      mimeType: "application/pdf",
      fileName: "a.pdf",
    });
    expect(prisma.item.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ id: "i1", userId: "u1" }) }),
    );
  });

  it("is null when the item has no file", async () => {
    prisma.item.findFirst.mockResolvedValue(null);
    expect(await getItemFile("u1", "i1")).toBeNull();
  });
});

describe("item lists", () => {
  const long = { ...row, content: "first line" + String.fromCharCode(10) + "x".repeat(CONTENT_PREVIEW_CHARS * 4) };

  it("cuts a long content to its start in a list and says so", async () => {
    prisma.item.findMany.mockResolvedValue([long, row]);
    prisma.item.count.mockResolvedValue(2);

    const { items } = await getItemsByType("u1", "snippets");

    expect(items[0].content).toHaveLength(CONTENT_PREVIEW_CHARS);
    expect(items[0].content?.startsWith("first line" + String.fromCharCode(10))).toBe(true);
    expect(items[0].contentTruncated).toBe(true);
    expect(items[1].content).toBe("x");
    expect(items[1]).not.toHaveProperty("contentTruncated");
  });

  it("caps a type's list, keeps the user filter last, and reports the full count", async () => {
    prisma.item.findMany.mockResolvedValue([row]);
    prisma.item.count.mockResolvedValue(512);

    const result = await getItemsByType("u1", "snippets");

    expect(result.total).toBe(512);
    expect(prisma.item.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: ITEM_LIST_LIMIT, where: { itemType: { slug: "snippets", isSystem: true }, userId: "u1" } }),
    );
  });

  it("caps the pinned items", async () => {
    prisma.item.findMany.mockResolvedValue([]);

    await getPinnedItems("u1");

    expect(prisma.item.findMany).toHaveBeenCalledWith(expect.objectContaining({ take: ITEM_LIST_LIMIT }));
  });

  it("sends the whole content for one item", async () => {
    prisma.item.findFirst.mockResolvedValue(long);

    const item = await getItemById("u1", "item-1");

    expect(item?.content).toBe(long.content);
    expect(item).not.toHaveProperty("contentTruncated");
  });
});

describe("createItem collections", () => {
  it("links the item to the collections the user owns and drops the others", async () => {
    tx.collection.findMany.mockResolvedValue([{ id: "c1" }]);

    await createItem("u1", { ...data, collectionIds: ["c1", "someone-elses"] });

    expect(tx.collection.findMany).toHaveBeenCalledWith({
      where: { userId: "u1", id: { in: ["c1", "someone-elses"] } },
      select: { id: true },
    });
    expect(tx.item.create.mock.calls[0][0].data.collections).toEqual({ create: [{ collectionId: "c1" }] });
  });

  it("does not look collections up when none were chosen", async () => {
    await createItem("u1", data);

    expect(tx.collection.findMany).not.toHaveBeenCalled();
    expect(tx.item.create.mock.calls[0][0].data.collections).toEqual({ create: [] });
  });
});

describe("updateItem collections", () => {
  const fields = { title: "Hook", description: null, content: "x", url: null, language: "ts", tags: [] };

  beforeEach(() => {
    tx.item.findFirst.mockResolvedValue(row);
    tx.item.update.mockResolvedValue(row);
  });

  it("replaces the item's collections with the owned ones from the selection", async () => {
    tx.collection.findMany.mockResolvedValue([{ id: "c2" }]);

    await updateItem("u1", "item-1", { ...fields, collectionIds: ["c2", "foreign"] });

    expect(tx.collection.findMany).toHaveBeenCalledWith({
      where: { userId: "u1", id: { in: ["c2", "foreign"] } },
      select: { id: true },
    });
    expect(tx.item.update.mock.calls[0][0].data.collections).toEqual({
      deleteMany: {},
      create: [{ collectionId: "c2" }],
    });
  });

  it("removes every link when the selection is empty", async () => {
    await updateItem("u1", "item-1", { ...fields, collectionIds: [] });

    expect(tx.collection.findMany).not.toHaveBeenCalled();
    expect(tx.item.update.mock.calls[0][0].data.collections).toEqual({ deleteMany: {}, create: [] });
  });

  it("leaves the collections alone when no selection is given", async () => {
    await updateItem("u1", "item-1", fields);

    expect(tx.item.update.mock.calls[0][0].data).not.toHaveProperty("collections");
  });

  it("changes nothing for an item the user does not own", async () => {
    tx.item.findFirst.mockResolvedValue(null);

    expect(await updateItem("u1", "item-1", { ...fields, collectionIds: ["c1"] })).toBeNull();
    expect(tx.item.update).not.toHaveBeenCalled();
  });
});

describe("getFavoriteItems", () => {
  it("takes a smaller limit when asked", async () => {
    prisma.item.findMany.mockResolvedValue([]);
    await getFavoriteItems("u1", 5);
    expect(prisma.item.findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 5 }));
  });

  it("lists only the user's favorites, most recently updated first", async () => {
    prisma.item.findMany.mockResolvedValue([
      {
        id: "i1",
        title: "Hook",
        updatedAt: new Date("2026-02-01T00:00:00Z"),
        itemType: { name: "snippet", icon: "Code", color: "#fff" },
      },
    ]);

    expect(await getFavoriteItems("u1")).toEqual([
      {
        id: "i1",
        title: "Hook",
        type: { name: "snippet", icon: "Code", color: "#fff" },
        updatedAt: "2026-02-01T00:00:00.000Z",
      },
    ]);
    expect(prisma.item.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "u1", isFavorite: true },
        orderBy: { updatedAt: "desc" },
        take: ITEM_LIST_LIMIT,
      }),
    );
  });
});

describe("setItemFavorite", () => {
  beforeEach(() => vi.clearAllMocks());

  it("updates only the user's own item and reports success", async () => {
    prisma.item.updateMany.mockResolvedValue({ count: 1 });
    expect(await setItemFavorite("u1", "i1", true)).toBe(true);
    expect(prisma.item.updateMany).toHaveBeenCalledWith({
      where: { id: "i1", userId: "u1" },
      data: { isFavorite: true },
    });
  });

  it("returns false when nothing matched (missing or someone else's item)", async () => {
    prisma.item.updateMany.mockResolvedValue({ count: 0 });
    expect(await setItemFavorite("u2", "i1", false)).toBe(false);
  });
});
