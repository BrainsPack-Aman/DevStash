import { prisma } from "@/lib/prisma";
import type { CollectionTypeSummary, DashboardCollection } from "@/types/dashboard";

export const RECENT_COLLECTIONS_LIMIT = 6;

async function findCollections(userId: string, limit?: number): Promise<DashboardCollection[]> {
  const collections = await prisma.collection.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    take: limit,
    include: {
      defaultType: true,
      items: { select: { item: { select: { itemType: true } } } },
    },
  });

  return collections.map((collection) => {
    const counts = new Map<string, CollectionTypeSummary>();
    for (const { item } of collection.items) {
      const { id, name, icon, color } = item.itemType;
      const entry = counts.get(id) ?? { id, name, icon, color, count: 0 };
      entry.count += 1;
      counts.set(id, entry);
    }

    // Most-used type first; name breaks ties so the order is stable.
    const types = [...counts.values()].sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name),
    );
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
      itemCount: collection.items.length,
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
