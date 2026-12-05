import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type { CollectionTypeSummary, DashboardCollection, ItemOption } from "@/types/dashboard";

export const RECENT_COLLECTIONS_LIMIT = 6;
/** Most items a collection picker lists. */
export const ITEM_OPTIONS_LIMIT = 500;

/** How many items of each type the collections hold, counted by the database. */
async function countItemsByType(collectionIds: string[]) {
  if (collectionIds.length === 0) return new Map<string, Map<string, number>>();

  const rows = await prisma.$queryRaw<{ collectionId: string; itemTypeId: string; count: number }[]>`
    SELECT ic."collectionId", i."itemTypeId", COUNT(*)::int AS count
    FROM "ItemCollection" ic
    JOIN "Item" i ON i."id" = ic."itemId"
    WHERE ic."collectionId" IN (${Prisma.join(collectionIds)})
    GROUP BY ic."collectionId", i."itemTypeId"
  `;

  const byCollection = new Map<string, Map<string, number>>();
  for (const { collectionId, itemTypeId, count } of rows) {
    const counts = byCollection.get(collectionId) ?? new Map<string, number>();
    counts.set(itemTypeId, count);
    byCollection.set(collectionId, counts);
  }
  return byCollection;
}

async function findCollections(
  userId: string,
  limit?: number,
  where: Prisma.CollectionWhereInput = {},
): Promise<DashboardCollection[]> {
  const collections = await prisma.collection.findMany({
    // userId last, so a filter can never widen the query to another user.
    where: { ...where, userId },
    orderBy: { updatedAt: "desc" },
    take: limit,
    include: { defaultType: true },
  });

  // One grouped count instead of a row per item, which grew with every item in every collection.
  const countsByCollection = await countItemsByType(collections.map((collection) => collection.id));
  const typeIds = new Set([...countsByCollection.values()].flatMap((counts) => [...counts.keys()]));
  const itemTypes = new Map(
    (typeIds.size > 0 ? await prisma.itemType.findMany({ where: { id: { in: [...typeIds] } } }) : []).map(
      (type) => [type.id, type],
    ),
  );

  return collections.map((collection) => {
    const types: CollectionTypeSummary[] = [];
    let itemCount = 0;
    for (const [typeId, count] of countsByCollection.get(collection.id) ?? []) {
      itemCount += count;
      const type = itemTypes.get(typeId);
      if (type) types.push({ id: type.id, name: type.name, icon: type.icon, color: type.color, count });
    }

    // Most-used type first; name breaks ties so the order is stable.
    types.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    const { defaultType } = collection;
    const primaryType =
      types[0] ??
      (defaultType
        ? {
            id: defaultType.id,
            name: defaultType.name,
            icon: defaultType.icon,
            color: defaultType.color,
            count: 0,
          }
        : null);

    return {
      id: collection.id,
      name: collection.name,
      description: collection.description ?? "",
      isFavorite: collection.isFavorite,
      itemCount,
      updatedAt: collection.updatedAt.toISOString(),
      primaryType,
      types,
    };
  });
}

export function getRecentCollections(
  userId: string,
  limit = RECENT_COLLECTIONS_LIMIT,
): Promise<DashboardCollection[]> {
  return findCollections(userId, limit);
}

// Every collection, most recently updated first (the sidebar splits favorites from the rest).
export function getAllCollections(userId: string): Promise<DashboardCollection[]> {
  return findCollections(userId);
}

/** The user's favorite collections, most recently updated first. */
export function getFavoriteCollections(userId: string): Promise<DashboardCollection[]> {
  return findCollections(userId, undefined, { isFavorite: true });
}

/** Maximum length of a search query; longer text is cut. */
export const SEARCH_QUERY_MAX = 100;

/** The user's collections whose name or description contains `query` (plain text, not a pattern). */
export function searchCollections(userId: string, query: string): Promise<DashboardCollection[]> {
  const contains = { contains: query.slice(0, SEARCH_QUERY_MAX), mode: "insensitive" as const };
  return findCollections(userId, ITEM_OPTIONS_LIMIT, { OR: [{ name: contains }, { description: contains }] });
}

/** One of the user's collections, or null when it does not exist or belongs to someone else. */
export async function getCollectionById(userId: string, id: string): Promise<DashboardCollection | null> {
  const [collection] = await findCollections(userId, 1, { id });
  return collection ?? null;
}

export async function getCollectionStats(userId: string): Promise<{
  totalCollections: number;
  favoriteCollections: number;
}> {
  const where = { userId };
  const [totalCollections, favoriteCollections] = await Promise.all([
    prisma.collection.count({ where }),
    prisma.collection.count({ where: { ...where, isFavorite: true } }),
  ]);
  return { totalCollections, favoriteCollections };
}

/** Ids from `ids` of items that belong to the user, so someone else's item is never linked. */
async function ownedItemIds(
  tx: Pick<typeof prisma, "item">,
  userId: string,
  ids: string[],
): Promise<string[]> {
  if (ids.length === 0) return [];
  const rows = await tx.item.findMany({ where: { userId, id: { in: ids } }, select: { id: true } });
  return rows.map((row) => row.id);
}

/** Creates a collection owned by the user, holding the given items of theirs (none by default). */
/**
 * True when the user already has a collection with this name (ignoring upper and lower case).
 * `exceptId` leaves one collection out, so renaming a collection to its own name is allowed.
 */
export async function isCollectionNameTaken(userId: string, name: string, exceptId?: string): Promise<boolean> {
  const found = await prisma.collection.findFirst({
    where: { userId, name: { equals: name.trim(), mode: "insensitive" }, ...(exceptId && { id: { not: exceptId } }) },
    select: { id: true },
  });
  return found !== null;
}

export async function createCollection(
  userId: string,
  input: { name: string; description: string | null; itemIds?: string[] },
): Promise<DashboardCollection> {
  const itemIds = await ownedItemIds(prisma, userId, input.itemIds ?? []);
  const collection = await prisma.collection.create({
    data: {
      userId,
      name: input.name,
      description: input.description,
      ...(itemIds.length > 0 && { items: { create: itemIds.map((itemId) => ({ itemId })) } }),
    },
  });
  return {
    id: collection.id,
    name: collection.name,
    description: collection.description ?? "",
    isFavorite: collection.isFavorite,
    itemCount: itemIds.length,
    updatedAt: collection.updatedAt.toISOString(),
    primaryType: null,
    types: [],
  };
}

/**
 * The user's items for a picker, newest first. With a collection id, only the items that are not
 * in it yet. Null when that collection does not exist or is someone else's.
 */
export async function listItemOptions(userId: string, collectionId?: string): Promise<ItemOption[] | null> {
  if (collectionId && !(await prisma.collection.findFirst({ where: { id: collectionId, userId }, select: { id: true } }))) {
    return null;
  }
  const rows = await prisma.item.findMany({
    where: { userId, ...(collectionId && { collections: { none: { collectionId } } }) },
    orderBy: { createdAt: "desc" },
    take: ITEM_OPTIONS_LIMIT,
    select: { id: true, title: true, itemType: { select: { name: true, icon: true, color: true } } },
  });
  return rows.map((row) => ({ id: row.id, title: row.title, type: row.itemType }));
}

/**
 * Puts the user's items in one of their collections; items already in it are skipped and items
 * that are not the user's are dropped. Returns how many were added, or null when the collection
 * does not exist or is someone else's.
 */
export async function addItemsToCollection(
  userId: string,
  collectionId: string,
  itemIds: string[],
): Promise<number | null> {
  return prisma.$transaction(async (tx) => {
    const collection = await tx.collection.findFirst({ where: { id: collectionId, userId }, select: { id: true } });
    if (!collection) return null;
    const owned = await ownedItemIds(tx, userId, itemIds);
    const { count } = await tx.itemCollection.createMany({
      data: owned.map((itemId) => ({ itemId, collectionId })),
      skipDuplicates: true,
    });
    // Touching the collection moves it to the top of "recently updated".
    if (count > 0) await tx.collection.update({ where: { id: collectionId }, data: { updatedAt: new Date() } });
    return count;
  });
}

/**
 * Takes an item out of one of the user's collections. Only the link goes; the item stays. False
 * when the collection does not exist or is someone else's.
 */
export async function removeItemFromCollection(userId: string, collectionId: string, itemId: string): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const collection = await tx.collection.findFirst({ where: { id: collectionId, userId }, select: { id: true } });
    if (!collection) return false;
    await tx.itemCollection.deleteMany({ where: { collectionId, itemId } });
    await tx.collection.update({ where: { id: collectionId }, data: { updatedAt: new Date() } });
    return true;
  });
}

/**
 * Updates the name and description of one of the user's collections. Null when it does not exist
 * or belongs to someone else.
 */
export async function updateCollection(
  userId: string,
  id: string,
  input: { name: string; description: string | null },
): Promise<DashboardCollection | null> {
  // userId in the filter, so another user's collection is never touched.
  const { count } = await prisma.collection.updateMany({
    where: { id, userId },
    data: { name: input.name, description: input.description },
  });
  if (count === 0) return null;
  return getCollectionById(userId, id);
}

/**
 * Deletes one of the user's collections. Only the collection and its links to items go (the links
 * cascade); the items themselves stay and simply stop being in it. False when it does not exist
 * or belongs to someone else.
 */
export async function deleteCollection(userId: string, id: string): Promise<boolean> {
  const { count } = await prisma.collection.deleteMany({ where: { id, userId } });
  return count > 0;
}

/**
 * Sets the favorite flag of one of the user's collections. Returns false when it does not exist or
 * belongs to someone else. Prisma also bumps `updatedAt`, so a new favorite sorts first on the
 * Favorites page.
 */
export async function setCollectionFavorite(userId: string, id: string, isFavorite: boolean): Promise<boolean> {
  const { count } = await prisma.collection.updateMany({ where: { id, userId }, data: { isFavorite } });
  return count > 0;
}
