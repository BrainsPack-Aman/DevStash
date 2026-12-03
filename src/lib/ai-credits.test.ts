import { describe, expect, it } from "vitest";

import {
  canStartDraft,
  draftState,
  FREE_AI_CREDITS,
  MAX_CALLS_PER_DRAFT,
  OPEN_DRAFT_WINDOW_MS,
  openDraftCutoff,
} from "@/lib/ai-credits";

describe("canStartDraft", () => {
  it("lets a free user start while credits plus open drafts are under the limit", () => {
    expect(FREE_AI_CREDITS).toBe(5);
    expect(canStartDraft({ isPro: false, creditsUsed: 0, openDrafts: 0 })).toBe(true);
    expect(canStartDraft({ isPro: false, creditsUsed: 4, openDrafts: 0 })).toBe(true);
    expect(canStartDraft({ isPro: false, creditsUsed: 2, openDrafts: 2 })).toBe(true);
  });

  it("stops a free user at the limit, counting open drafts", () => {
    expect(canStartDraft({ isPro: false, creditsUsed: 5, openDrafts: 0 })).toBe(false);
    expect(canStartDraft({ isPro: false, creditsUsed: 4, openDrafts: 1 })).toBe(false);
    expect(canStartDraft({ isPro: false, creditsUsed: 0, openDrafts: 5 })).toBe(false);
    expect(canStartDraft({ isPro: false, creditsUsed: 7, openDrafts: 3 })).toBe(false);
  });

  it("never stops a paid user", () => {
    expect(canStartDraft({ isPro: true, creditsUsed: 500, openDrafts: 50 })).toBe(true);
  });
});

describe("draftState", () => {
  const now = Date.UTC(2026, 11, 3, 12);
  const fresh = new Date(now - 60_000);

  it("reuses an open draft with calls left", () => {
    expect(draftState({ calls: 0, itemId: null, createdAt: fresh }, now)).toBe("reusable");
    expect(draftState({ calls: MAX_CALLS_PER_DRAFT - 1, itemId: null, createdAt: fresh }, now)).toBe("reusable");
  });

  it("reports a draft that used all its calls", () => {
    expect(draftState({ calls: MAX_CALLS_PER_DRAFT, itemId: null, createdAt: fresh }, now)).toBe("limit");
  });

  it("closes a draft that became an item or is older than a day", () => {
    expect(draftState({ calls: 1, itemId: "item-1", createdAt: fresh }, now)).toBe("closed");
    expect(draftState({ calls: 1, itemId: null, createdAt: new Date(now - OPEN_DRAFT_WINDOW_MS) }, now)).toBe("closed");
    expect(draftState({ calls: 1, itemId: null, createdAt: new Date(now - OPEN_DRAFT_WINDOW_MS + 1000) }, now)).toBe("reusable");
  });
});

describe("openDraftCutoff", () => {
  it("is one window before now", () => {
    const now = Date.UTC(2026, 11, 3, 12);
    expect(openDraftCutoff(now).getTime()).toBe(now - OPEN_DRAFT_WINDOW_MS);
  });
});
