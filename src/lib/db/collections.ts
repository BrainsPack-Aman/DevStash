import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type { CollectionTypeSummary, DashboardCollection } from "@/types/dashboard";

export const RECENT_COLLECTIONS_LIMIT = 6;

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

/** Creates a collection owned by the user; a new collection holds no items yet. */
export async function createCollection(
  userId: string,
  input: { name: string; description: string | null },
): Promise<DashboardCollection> {
  const collection = await prisma.collection.create({
    data: { userId, name: input.name, description: input.description },
  });
  return {
    id: collection.id,
    name: collection.name,
    description: collection.description ?? "",
    isFavorite: collection.isFavorite,
    itemCount: 0,
    updatedAt: collection.updatedAt.toISOString(),
    primaryType: null,
    types: [],
  };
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
