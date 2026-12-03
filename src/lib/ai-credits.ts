/** Items a free user may create with AI fill before the upgrade prompt appears. */
export const FREE_AI_CREDITS = 5;

/** AI calls one dialog (one draft) may make: a paste, an edit of it, a changed type. */
export const MAX_CALLS_PER_DRAFT = 3;

/** An open draft counts against the free credits for this long, then the credit is free again. */
export const OPEN_DRAFT_WINDOW_MS = 24 * 60 * 60 * 1000;

/** When a draft stops being open: drafts created before this are no longer counted or reusable. */
export function openDraftCutoff(now = Date.now()): Date {
  return new Date(now - OPEN_DRAFT_WINDOW_MS);
}

/**
 * Whether a new draft may start. Paid users always may; free users may while the items they
 * created with AI plus their open drafts are fewer than the free credits.
 */
export function canStartDraft(quota: { isPro: boolean; creditsUsed: number; openDrafts: number }): boolean {
  return quota.isPro || quota.creditsUsed + quota.openDrafts < FREE_AI_CREDITS;
}

/** Whether an existing draft of the user's may take another AI call. */
export function draftState(
  draft: { calls: number; itemId: string | null; createdAt: Date },
  now = Date.now(),
): "reusable" | "limit" | "closed" {
  if (draft.itemId !== null) return "closed";
  if (now - draft.createdAt.getTime() >= OPEN_DRAFT_WINDOW_MS) return "closed";
  return draft.calls >= MAX_CALLS_PER_DRAFT ? "limit" : "reusable";
}
