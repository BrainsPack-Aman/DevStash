import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type { DashboardItem, ItemDetail, ItemType } from "@/types/dashboard";

export const RECENT_ITEMS_LIMIT = 10;

// No auth yet: the dashboard shows the seeded demo user's data.
const DEMO_USER_EMAIL = "demo@devstash.io";
const userWhere = { user: { email: DEMO_USER_EMAIL } };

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

function findItems(where: object, take?: number) {
  return prisma.item.findMany({
    where: { ...userWhere, ...where },
    orderBy: { createdAt: "desc" },
    take,
    select: itemSelect,
  });
}

function toDashboardItem(row: ItemRow): DashboardItem {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? "",
    contentType: row.contentType,
    content: row.content,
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

export async function getPinnedItems(): Promise<DashboardItem[]> {
  return (await findItems({ isPinned: true })).map(toDashboardItem);
}

export async function getRecentItems(limit = RECENT_ITEMS_LIMIT): Promise<DashboardItem[]> {
  return (await findItems({}, limit)).map(toDashboardItem);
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

/** One item with its collections, or null when it does not exist. */
export async function getItemById(id: string): Promise<ItemDetail | null> {
  const row = await prisma.item.findFirst({ where: { ...userWhere, id }, select: itemDetailSelect });
  return row ? toItemDetail(row) : null;
}

/** Links to the user's tags with these names, creating the ones that do not exist yet. */
function tagLinks(userId: string, names: string[]) {
  return names.map((name) => ({
    tag: { connectOrCreate: { where: { userId_name: { userId, name } }, create: { name, userId } } },
  }));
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
  const { slug, tags, file, ...fields } = data;

  const itemType = await prisma.itemType.findFirst({
    where: { slug, isSystem: true },
    select: { id: true },
  });
  if (!itemType) return null;

  // Looked up before the transaction, which should hold as little work as possible.
  const isPro = draftId
    ? ((await prisma.user.findUnique({ where: { id: userId }, select: { isPro: true } }))?.isPro ?? false)
    : false;

  return prisma.$transaction(
    async (tx) => {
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
}

/**
 * Updates an item that belongs to `userId` and replaces its tags (existing links are removed,
 * new names are connected or created). Returns null when the user has no such item.
 */
export async function updateItem(
  userId: string,
  id: string,
  data: ItemUpdateData,
): Promise<ItemDetail | null> {
  const { tags, ...fields } = data;

  return prisma.$transaction(async (tx) => {
    const owned = await tx.item.findFirst({ where: { id, userId }, select: { id: true } });
    if (!owned) return null;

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

/** Items of one system type, newest first. */
export async function getItemsByType(slug: string): Promise<DashboardItem[]> {
  return (await findItems({ itemType: { slug, isSystem: true } })).map(toDashboardItem);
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

export async function getItemStats(): Promise<{ totalItems: number; favoriteItems: number }> {
  const [totalItems, favoriteItems] = await Promise.all([
    prisma.item.count({ where: userWhere }),
    prisma.item.count({ where: { ...userWhere, isFavorite: true } }),
  ]);
  return { totalItems, favoriteItems };
}

// Sidebar order; any other system type is listed after these.
const SYSTEM_TYPE_ORDER = ["snippets", "prompts", "commands", "notes", "files", "images", "links"];

export async function getSystemItemTypes(): Promise<ItemType[]> {
  const types = await prisma.itemType.findMany({
    where: { isSystem: true },
    include: { _count: { select: { items: { where: userWhere } } } },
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
