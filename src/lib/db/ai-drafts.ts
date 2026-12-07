import { prisma } from "@/lib/prisma";
import { MAX_CALLS_PER_DRAFT, openDraftCutoff } from "@/lib/ai-credits";
import { isProActive } from "@/lib/plans";

export interface AiQuota {
  isPro: boolean;
  /** Items the user created with AI fill. */
  creditsUsed: number;
  /** Drafts from the last day that did not become an item. */
  openDrafts: number;
}

/** What the user's AI allowance looks like, or null when the user does not exist. */
export async function getAiQuota(userId: string): Promise<AiQuota | null> {
  const [user, openDrafts] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { isPro: true, proExpiresAt: true, aiCreditsUsed: true } }),
    prisma.aiDraft.count({ where: { userId, itemId: null, createdAt: { gt: openDraftCutoff() } } }),
  ]);
  return user ? { isPro: isProActive(user), creditsUsed: user.aiCreditsUsed, openDrafts } : null;
}

/** The user's own draft with this id, or null (another user's draft is never returned). */
export async function findDraft(userId: string, draftId: string) {
  return prisma.aiDraft.findFirst({
    where: { id: draftId, userId },
    select: { id: true, calls: true, itemId: true, createdAt: true },
  });
}

/** Starts a draft for a first successful AI call and returns its id. */
export async function startDraft(userId: string): Promise<string> {
  const draft = await prisma.aiDraft.create({ data: { userId, calls: 1 }, select: { id: true } });
  return draft.id;
}

/** Counts one more AI call on an open draft. False when it is closed or has no calls left. */
export async function addDraftCall(userId: string, draftId: string): Promise<boolean> {
  const { count } = await prisma.aiDraft.updateMany({
    where: {
      id: draftId,
      userId,
      itemId: null,
      calls: { lt: MAX_CALLS_PER_DRAFT },
      createdAt: { gt: openDraftCutoff() },
    },
    data: { calls: { increment: 1 } },
  });
  return count > 0;
}
