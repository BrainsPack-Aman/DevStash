import type { Prisma } from "@/generated/prisma/client";
import { isProActive } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import type { DashboardItem, FavoriteItem, ItemDetail, ItemType } from "@/types/dashboard";

export const RECENT_ITEMS_LIMIT = 10;
/** The most items one list (a type's page, the pinned items) loads; the newest come first. */
export const ITEM_LIST_LIMIT = 200;
/**
 * How much of an item's content a list card carries. A card shows only the first line, so the
 * rest is left out of the page sent to the browser; the card's copy button fetches the full text.
 */
export const CONTENT_PREVIEW_CHARS = 500;

const itemSelect = {
  id: true,
  title: true,
  description: true,
  contentType: true,
  content: true,
  language: true,
  url: true,
  isFavorite: true,
  isPinned: true,
  createdAt: true,
  fileName: true,
  fileSize: true,
  fileFormat: true,
  itemType: { select: { name: true, icon: true, color: true } },
  tags: { select: { tag: { select: { name: true } } } },
} as const;

type ItemRow = Awaited<ReturnType<typeof findItems>>[number];

function findItems(userId: string, where: Prisma.ItemWhereInput, take?: number) {
  return prisma.item.findMany({
    // userId last, so a filter can never widen the query to another user.
    where: { ...where, userId },
    orderBy: { createdAt: "desc" },
    take,
    select: itemSelect,
  });
}

/** `preview` cuts the content to its first characters, for cards in a list. */
function toDashboardItem(row: ItemRow, preview = false): DashboardItem {
  const truncated = preview && row.content !== null && row.content.length > CONTENT_PREVIEW_CHARS;
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? "",
    contentType: row.contentType,
    content: truncated ? row.content!.slice(0, CONTENT_PREVIEW_CHARS) : row.content,
    ...(truncated && { contentTruncated: true }),
    language: row.language,
    url: row.url,
    isFavorite: row.isFavorite,
    isPinned: row.isPinned,
    createdAt: row.createdAt.toISOString(),
    type: row.itemType,
    tags: row.tags.map(({ tag }) => tag.name).sort(),
    fileName: row.fileName,
    fileSize: row.fileSize,
    fileFormat: row.fileFormat,
  };
}

export async function getPinnedItems(userId: string): Promise<DashboardItem[]> {
  return (await findItems(userId, { isPinned: true }, ITEM_LIST_LIMIT)).map((row) => toDashboardItem(row, true));
}

export async function getRecentItems(userId: string, limit = RECENT_ITEMS_LIMIT): Promise<DashboardItem[]> {
  return (await findItems(userId, {}, limit)).map((row) => toDashboardItem(row, true));
}

/**
 * The user's items whose title, description, content, URL or a tag contains `query` (at most
 * `ITEM_LIST_LIMIT`, newest first). `contains` matches the text literally, so characters such as
 * `[`, `(` or `*` are never read as a pattern.
 */
export async function searchItems(userId: string, query: string): Promise<DashboardItem[]> {
  const contains = { contains: query.slice(0, 100), mode: "insensitive" as const };
  const rows = await findItems(
    userId,
    {
      OR: [
        { title: contains },
        { description: contains },
        { content: contains },
        { url: contains },
        { tags: { some: { tag: { name: contains } } } },
      ],
    },
    ITEM_LIST_LIMIT,
  );
  return rows.map((row) => toDashboardItem(row, true));
}

/** The user's favorite items, most recently updated first (at most `ITEM_LIST_LIMIT`). */
export async function getFavoriteItems(userId: string, limit = ITEM_LIST_LIMIT): Promise<FavoriteItem[]> {
  const rows = await prisma.item.findMany({
    where: { userId, isFavorite: true },
    orderBy: { updatedAt: "desc" },
    take: limit,
    select: { id: true, title: true, updatedAt: true, itemType: { select: { name: true, icon: true, color: true } } },
  });
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    type: row.itemType,
    updatedAt: row.updatedAt.toISOString(),
  }));
}

const itemDetailSelect = {
  ...itemSelect,
  fileMimeType: true,
  fileResourceType: true,
  updatedAt: true,
  collections: {
    select: { collection: { select: { id: true, name: true } } },
    orderBy: { collection: { name: "asc" } },
  },
} as const;

type ItemDetailRow = Prisma.ItemGetPayload<{ select: typeof itemDetailSelect }>;

function toItemDetail(row: ItemDetailRow): ItemDetail {
  return {
    ...toDashboardItem(row),
    fileName: row.fileName,
    fileSize: row.fileSize,
    fileFormat: row.fileFormat,
    fileMimeType: row.fileMimeType,
    fileKind: row.fileResourceType === "image" ? "image" : row.fileResourceType === "raw" ? "file" : null,
    updatedAt: row.updatedAt.toISOString(),
    collections: row.collections.map(({ collection }) => collection),
  };
}

/** One item of `userId` with its collections, or null when it does not exist or is not theirs. */
export async function getItemById(userId: string, id: string): Promise<ItemDetail | null> {
  const row = await prisma.item.findFirst({ where: { userId, id }, select: itemDetailSelect });
  return row ? toItemDetail(row) : null;
}

/** Links to the user's tags with these names, creating the ones that do not exist yet. */
function tagLinks(userId: string, names: string[]) {
  return names.map((name) => ({
    tag: { connectOrCreate: { where: { userId_name: { userId, name } }, create: { name, userId } } },
  }));
}

/** The ids among `ids` that are collections of `userId`; anyone else's, or unknown, are dropped. */
async function ownedCollectionIds(
  tx: Pick<typeof prisma, "collection">,
  userId: string,
  ids: string[],
): Promise<string[]> {
  if (ids.length === 0) return [];
  const rows = await tx.collection.findMany({ where: { userId, id: { in: ids } }, select: { id: true } });
  return rows.map((row) => row.id);
}

/** The Cloudinary reference stored with a file or image item. Never sent to the browser. */
export interface ItemFileData {
  publicId: string;
  url: string;
  resourceType: "image" | "raw";
  format: string;
  mimeType: string;
  fileName: string;
  fileSize: number;
}

export interface ItemCreateData {
  slug: string;
  contentType: "TEXT" | "URL" | "FILE";
  file?: ItemFileData;
  title: string;
  description: string | null;
  content: string | null;
  url: string | null;
  language: string | null;
  tags: string[];
  /** Collections to put the item in; ones the user does not own are ignored. */
  collectionIds?: string[];
}

/**
 * Creates an item for `userId` under the system item type with `data.slug`, connecting or
 * creating its tags. Returns null when that item type does not exist.
 */
export async function createItem(
  userId: string,
  data: ItemCreateData,
  draftId?: string,
): Promise<ItemDetail | null> {
  const { slug, tags, file, collectionIds = [], ...fields } = data;

  const itemType = await prisma.itemType.findFirst({
    where: { slug, isSystem: true },
    select: { id: true },
  });
  if (!itemType) return null;

  // Looked up before the transaction, which should hold as little work as possible.
  const buyer = draftId
    ? await prisma.user.findUnique({ where: { id: userId }, select: { isPro: true, proExpiresAt: true } })
    : null;
  const isPro = buyer ? isProActive(buyer) : false;

  return prisma.$transaction(
    async (tx) => {
      const collectionLinks = await ownedCollectionIds(tx, userId, collectionIds);
      const row = await tx.item.create({
        data: {
          ...fields,
          ...(file && {
            fileUrl: file.url,
            filePublicId: file.publicId,
            fileResourceType: file.resourceType,
            fileFormat: file.format,
            fileMimeType: file.mimeType,
            fileName: file.fileName,
            fileSize: file.fileSize,
          }),
          userId,
          itemTypeId: itemType.id,
          tags: { create: tagLinks(userId, tags) },
          collections: { create: collectionLinks.map((collectionId) => ({ collectionId })) },
        },
        select: itemDetailSelect,
      });

      // An item created from an AI draft uses up one free credit. Claiming the draft (itemId still
      // null) is what makes it count once: a used, unknown or someone else's draft changes nothing.
      if (draftId) {
        const claimed = await tx.aiDraft.updateMany({
          where: { id: draftId, userId, itemId: null },
          data: { itemId: row.id },
        });
        if (claimed.count > 0 && !isPro) {
          await tx.user.update({ where: { id: userId }, data: { aiCreditsUsed: { increment: 1 } } });
        }
      }

      return toItemDetail(row);
    },
    // The default is 5 seconds. Creating an item links each tag with a few queries, and over a
    // slow connection to the database that is not enough: the claim failed and the item was lost.
    { maxWait: 10_000, timeout: 30_000 },
  );
}

export interface ItemUpdateData {
  title: string;
  description: string | null;
  content: string | null;
  url: string | null;
  language: string | null;
  tags: string[];
  /** When given, the item's collections become exactly these (ones the user does not own are ignored). */
  collectionIds?: string[];
}

/**
 * Updates an item that belongs to `userId` and replaces its tags (existing links are removed,
 * new names are connected or created), and its collections when `collectionIds` is given.
 * Returns null when the user has no such item.
 */
export async function updateItem(
  userId: string,
  id: string,
  data: ItemUpdateData,
): Promise<ItemDetail | null> {
  const { tags, collectionIds, ...fields } = data;

  return prisma.$transaction(async (tx) => {
    const owned = await tx.item.findFirst({ where: { id, userId }, select: { id: true } });
    if (!owned) return null;

    const collectionLinks = collectionIds ? await ownedCollectionIds(tx, userId, collectionIds) : null;

    await tx.item.update({
      where: { id },
      data: {
        ...fields,
        tags: {
          deleteMany: {},
          create: tags.map((name) => ({
            tag: {
              connectOrCreate: { where: { userId_name: { userId, name } }, create: { name, userId } },
            },
          })),
        },
        ...(collectionLinks && {
          collections: {
            deleteMany: {},
            create: collectionLinks.map((collectionId) => ({ collectionId })),
          },
        }),
      },
    });

    const row = await tx.item.findFirst({ where: { id, userId }, select: itemDetailSelect });
    return row ? toItemDetail(row) : null;
  });
}

/**
 * Deletes an item that belongs to `userId`. Its tag and collection links go with it; the tags
 * and collections stay. Returns false when the user has no such item.
 */
export async function deleteItem(userId: string, id: string): Promise<boolean> {
  const { count } = await prisma.item.deleteMany({ where: { id, userId } });
  return count > 0;
}

/**
 * Sets the favorite flag of one of the user's items. Returns false when the item does not exist or
 * belongs to someone else. Setting a value (not flipping it) keeps repeated requests harmless.
 * Prisma also bumps `updatedAt`, so a new favorite sorts first on the Favorites page.
 */
export async function setItemFavorite(userId: string, id: string, isFavorite: boolean): Promise<boolean> {
  const { count } = await prisma.item.updateMany({ where: { id, userId }, data: { isFavorite } });
  return count > 0;
}

/**
 * Sets the pinned flag of one of the user's items. Returns false when the item does not exist or
 * belongs to someone else. Setting a value (not flipping it) keeps repeated requests harmless.
 */
export async function setItemPinned(userId: string, id: string, isPinned: boolean): Promise<boolean> {
  const { count } = await prisma.item.updateMany({ where: { id, userId }, data: { isPinned } });
  return count > 0;
}

/** The stored file of an item, read from the database for the item's owner only. */
export interface ItemFileRef {
  publicId: string;
  resourceType: "image" | "raw";
  format: string | null;
  mimeType: string | null;
  fileName: string | null;
}

/**
 * The Cloudinary reference of an item that belongs to `userId`. Null when the item does not exist,
 * is someone else's, or has no file. Used by the download proxy and by deletion, so the public ID
 * and resource type always come from this trusted row and never from a request.
 */
export async function getItemFile(userId: string, id: string): Promise<ItemFileRef | null> {
  const row = await prisma.item.findFirst({
    where: { id, userId, filePublicId: { not: null } },
    select: { filePublicId: true, fileResourceType: true, fileFormat: true, fileMimeType: true, fileName: true },
  });
  if (!row?.filePublicId || (row.fileResourceType !== "image" && row.fileResourceType !== "raw")) return null;
  return {
    publicId: row.filePublicId,
    resourceType: row.fileResourceType,
    format: row.fileFormat,
    mimeType: row.fileMimeType,
    fileName: row.fileName,
  };
}

/** True when an item already uses this Cloudinary asset. */
export async function isFilePublicIdUsed(publicId: string): Promise<boolean> {
  return (await prisma.item.count({ where: { filePublicId: publicId } })) > 0;
}

/** The user's newest items of one system type (at most ITEM_LIST_LIMIT), and how many they have in all. */
export async function getItemsByType(
  userId: string,
  slug: string,
): Promise<{ items: DashboardItem[]; total: number }> {
  const where = { itemType: { slug, isSystem: true } };
  const [rows, total] = await Promise.all([
    findItems(userId, where, ITEM_LIST_LIMIT),
    prisma.item.count({ where: { ...where, userId } }),
  ]);
  return { items: rows.map((row) => toDashboardItem(row, true)), total };
}

/** The newest of the user's items in one collection (at most ITEM_LIST_LIMIT), and how many it holds in all. */
export async function getItemsByCollection(
  userId: string,
  collectionId: string,
): Promise<{ items: DashboardItem[]; total: number }> {
  const where = { collections: { some: { collectionId } } };
  const [rows, total] = await Promise.all([
    findItems(userId, where, ITEM_LIST_LIMIT),
    prisma.item.count({ where: { ...where, userId } }),
  ]);
  return { items: rows.map((row) => toDashboardItem(row, true)), total };
}

/** A system item type by its URL slug (e.g. "snippets"), or null if there is none. */
export async function getSystemItemTypeBySlug(
  slug: string,
): Promise<Pick<ItemType, "id" | "name" | "slug" | "icon" | "color"> | null> {
  return prisma.itemType.findFirst({
    where: { slug, isSystem: true },
    select: { id: true, name: true, slug: true, icon: true, color: true },
  });
}

export async function getItemStats(userId: string): Promise<{ totalItems: number; favoriteItems: number }> {
  const [totalItems, favoriteItems] = await Promise.all([
    prisma.item.count({ where: { userId } }),
    prisma.item.count({ where: { userId, isFavorite: true } }),
  ]);
  return { totalItems, favoriteItems };
}

// Sidebar order; any other system type is listed after these.
const SYSTEM_TYPE_ORDER = ["snippets", "prompts", "commands", "notes", "files", "images", "links"];

export async function getSystemItemTypes(userId: string): Promise<ItemType[]> {
  const types = await prisma.itemType.findMany({
    where: { isSystem: true },
    include: { _count: { select: { items: { where: { userId } } } } },
  });

  const rank = (slug: string) => {
    const index = SYSTEM_TYPE_ORDER.indexOf(slug);
    return index === -1 ? SYSTEM_TYPE_ORDER.length : index;
  };

  return types
    .map((type) => ({
      id: type.id,
      name: type.name,
      slug: type.slug,
      icon: type.icon,
      color: type.color,
      isSystem: type.isSystem,
      count: type._count.items,
    }))
    .sort((a, b) => rank(a.slug) - rank(b.slug));
}
