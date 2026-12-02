import { prisma } from "@/lib/prisma";
import type { ProfileData } from "@/types/profile";

// Sidebar order; any other type is listed after these.
const TYPE_ORDER = ["snippets", "prompts", "commands", "notes", "files", "images", "links"];

const rank = (slug: string) => {
  const index = TYPE_ORDER.indexOf(slug);
  return index === -1 ? TYPE_ORDER.length : index;
};

/** Everything the profile page shows for one user, or null when the user is gone. */
export async function getProfile(userId: string): Promise<ProfileData | null> {
  const [user, totalCollections, itemTypes] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true, image: true, createdAt: true, hashedPassword: true },
    }),
    prisma.collection.count({ where: { userId } }),
    prisma.itemType.findMany({
      where: { OR: [{ isSystem: true }, { userId }] },
      select: {
        id: true,
        name: true,
        slug: true,
        icon: true,
        color: true,
        _count: { select: { items: { where: { userId } } } },
      },
    }),
  ]);
  if (!user) {
    return null;
  }

  const typeCounts = itemTypes
    .map(({ _count, ...type }) => ({ ...type, count: _count.items }))
    .sort((a, b) => rank(a.slug) - rank(b.slug));

  return {
    name: user.name,
    email: user.email,
    image: user.image,
    createdAt: user.createdAt.toISOString(),
    hasPassword: user.hashedPassword !== null,
    totalItems: typeCounts.reduce((sum, type) => sum + type.count, 0),
    totalCollections,
    typeCounts,
  };
}
