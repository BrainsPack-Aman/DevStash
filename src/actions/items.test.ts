import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  createFileItem,
  createItem,
  deleteItem,
  fetchLinkMetadata,
  setItemFavorite,
  suggestItemDetails,
  updateItem,
} from "@/actions/items";
import { auth } from "@/auth";
import { suggestWithAi } from "@/lib/ai/suggest";
import { addDraftCall, findDraft, getAiQuota, startDraft } from "@/lib/db/ai-drafts";
import { fetchPageMetadata } from "@/lib/link-metadata";
import { checkActionRateLimit, rateLimitMessage } from "@/lib/rate-limit";
import { deleteAsset, getAsset, isCloudinaryConfigured } from "@/lib/cloudinary";
import {
  createItem as createItemInDb,
  deleteItem as deleteItemInDb,
  getItemFile,
  isFilePublicIdUsed,
  setItemFavorite as setItemFavoriteInDb,
  updateItem as updateItemInDb,
} from "@/lib/db/items";

vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/link-metadata", () => ({ fetchPageMetadata: vi.fn() }));
vi.mock("@/lib/ai/suggest", () => ({ suggestWithAi: vi.fn() }));
vi.mock("@/lib/db/ai-drafts", () => ({
  addDraftCall: vi.fn(),
  findDraft: vi.fn(),
  getAiQuota: vi.fn(),
  startDraft: vi.fn(),
}));
vi.mock("@/lib/rate-limit", () => ({ checkActionRateLimit: vi.fn(), rateLimitMessage: vi.fn() }));
vi.mock("@/lib/db/items", () => ({
  createItem: vi.fn(),
  updateItem: vi.fn(),
  deleteItem: vi.fn(),
  getItemFile: vi.fn(),
  isFilePublicIdUsed: vi.fn(),
  setItemFavorite: vi.fn(),
}));
vi.mock("@/lib/cloudinary", async () => {
  // The pure helpers stay real; only the calls that reach Cloudinary are replaced.
  const actual = await vi.importActual<typeof import("@/lib/cloudinary")>("@/lib/cloudinary");
  return { ...actual, deleteAsset: vi.fn(), getAsset: vi.fn(), isCloudinaryConfigured: vi.fn() };
});

const payload = { title: " Hook ", description: "d", content: "c", url: null, language: "ts", tags: ["a"] };

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(getItemFile).mockResolvedValue(null);
  vi.mocked(isCloudinaryConfigured).mockReturnValue(true);
});

describe("updateItem", () => {
  it("refuses when signed out", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);
    const result = await updateItem("i1", payload);
    expect(result.success).toBe(false);
    expect(updateItemInDb).not.toHaveBeenCalled();
  });

  it("returns field errors for invalid input without touching the database", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    const result = await updateItem("i1", { ...payload, title: " " });
    expect(result).toMatchObject({ success: false, fieldErrors: { title: "Title is required." } });
    expect(updateItemInDb).not.toHaveBeenCalled();
  });

  it("passes the chosen collections, and none when the form sent no selection", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    vi.mocked(updateItemInDb).mockResolvedValue({ id: "i1" } as never);

    await updateItem("i1", { ...payload, collectionIds: ["c1"] });
    expect(updateItemInDb).toHaveBeenLastCalledWith("u1", "i1", expect.objectContaining({ collectionIds: ["c1"] }));

    await updateItem("i1", payload);
    expect(vi.mocked(updateItemInDb).mock.calls.at(-1)?.[2].collectionIds).toBeUndefined();
  });

  it("saves with the session user and the cleaned data", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    const item = { id: "i1" } as never;
    vi.mocked(updateItemInDb).mockResolvedValue(item);

    const result = await updateItem("i1", payload);

    expect(result).toEqual({ success: true, data: item });
    expect(updateItemInDb).toHaveBeenCalledWith("u1", "i1", expect.objectContaining({ title: "Hook", tags: ["a"] }));
  });

  it("reports an item the user does not own as not found", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    vi.mocked(updateItemInDb).mockResolvedValue(null);
    expect(await updateItem("i1", payload)).toMatchObject({ success: false, error: "Item not found." });
  });

  it("returns a generic error when the database fails", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    vi.mocked(updateItemInDb).mockRejectedValue(new Error("boom"));
    expect(await updateItem("i1", payload)).toMatchObject({ success: false });
  });
});

describe("deleteItem", () => {
  it("refuses when signed out", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);
    expect((await deleteItem("i1")).success).toBe(false);
    expect(deleteItemInDb).not.toHaveBeenCalled();
  });

  it("deletes with the session user", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    vi.mocked(deleteItemInDb).mockResolvedValue(true);
    expect(await deleteItem("i1")).toEqual({ success: true });
    expect(deleteItemInDb).toHaveBeenCalledWith("u1", "i1");
  });

  it("reports an item the user does not own as not found", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    vi.mocked(deleteItemInDb).mockResolvedValue(false);
    expect(await deleteItem("i1")).toEqual({ success: false, error: "Item not found." });
  });

  it("returns a generic error when the database fails", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    vi.mocked(deleteItemInDb).mockRejectedValue(new Error("boom"));
    expect(await deleteItem("i1")).toEqual({
      success: false,
      error: "Something went wrong. Please try again.",
    });
  });
});

describe("createItem", () => {
  const newItem = { type: "snippet" as const, title: " Hook ", description: "d", content: "c", language: "ts", url: null, tags: ["a"] };

  it("refuses when signed out", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);
    expect((await createItem(newItem)).success).toBe(false);
    expect(createItemInDb).not.toHaveBeenCalled();
  });

  it("returns field errors for a link without a URL", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    const result = await createItem({ ...newItem, type: "link", url: "" });
    expect(result).toMatchObject({ success: false, fieldErrors: { url: "URL is required." } });
    expect(createItemInDb).not.toHaveBeenCalled();
  });

  it("creates with the session user and only the fields of the type", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    const item = { id: "i1" } as never;
    vi.mocked(createItemInDb).mockResolvedValue(item);

    const result = await createItem({ ...newItem, type: "prompt", url: "https://example.com" });

    expect(result).toEqual({ success: true, data: item });
    expect(createItemInDb).toHaveBeenCalledWith(
      "u1",
      expect.objectContaining({ slug: "prompts", contentType: "TEXT", title: "Hook", language: null, url: null }),
      undefined,
    );
  });

  it("passes the chosen collections to the database layer", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    vi.mocked(createItemInDb).mockResolvedValue({ id: "i1" } as never);

    await createItem({ ...newItem, collectionIds: ["c1", "c2"] });

    expect(createItemInDb).toHaveBeenCalledWith(
      "u1",
      expect.objectContaining({ collectionIds: ["c1", "c2"] }),
      undefined,
    );
  });

  it("stores a link as a URL item without content", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    vi.mocked(createItemInDb).mockResolvedValue({ id: "i1" } as never);

    await createItem({ ...newItem, type: "link", url: "https://example.com" });

    expect(createItemInDb).toHaveBeenCalledWith(
      "u1",
      expect.objectContaining({ slug: "links", contentType: "URL", url: "https://example.com", content: null }),
      undefined,
    );
  });

  it("reports a missing item type", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    vi.mocked(createItemInDb).mockResolvedValue(null);
    expect(await createItem(newItem)).toMatchObject({ success: false });
  });

  it("returns a generic error when the database fails", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    vi.mocked(createItemInDb).mockRejectedValue(new Error("boom"));
    expect(await createItem(newItem)).toMatchObject({ success: false, error: "Something went wrong. Please try again." });
  });
});

describe("fetchLinkMetadata", () => {
  const metadata = { title: "Next.js", description: "The React Framework", siteName: null };

  it("refuses when signed out", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);
    expect((await fetchLinkMetadata("https://example.com")).success).toBe(false);
    expect(fetchPageMetadata).not.toHaveBeenCalled();
  });

  it("refuses text that is not a URL", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    expect(await fetchLinkMetadata("just some text")).toEqual({ success: false, error: "Enter a valid URL." });
    expect(fetchPageMetadata).not.toHaveBeenCalled();
  });

  it("stops when the user is over the rate limit", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    vi.mocked(checkActionRateLimit).mockResolvedValue({ success: false, remaining: 0, reset: 1 });
    vi.mocked(rateLimitMessage).mockReturnValue("Too many attempts.");
    expect(await fetchLinkMetadata("https://example.com")).toEqual({ success: false, error: "Too many attempts." });
    expect(fetchPageMetadata).not.toHaveBeenCalled();
  });

  it("reads the page, limiting by user and adding https:// to a bare domain", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    vi.mocked(checkActionRateLimit).mockResolvedValue({ success: true, remaining: 29, reset: 0 });
    vi.mocked(fetchPageMetadata).mockResolvedValue(metadata);

    expect(await fetchLinkMetadata("example.com/docs")).toEqual({ success: true, data: metadata });
    expect(checkActionRateLimit).toHaveBeenCalledWith("linkMetadata", "u1");
    expect(fetchPageMetadata).toHaveBeenCalledWith("https://example.com/docs");
  });

  it("reports a page that cannot be read without throwing", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    vi.mocked(checkActionRateLimit).mockResolvedValue({ success: true, remaining: 29, reset: 0 });
    vi.mocked(fetchPageMetadata).mockRejectedValue(new Error("blocked"));
    expect(await fetchLinkMetadata("https://example.com")).toEqual({ success: false, error: "Could not read that page." });
  });
});

describe("createItem with an AI draft", () => {
  const newItem = { type: "snippet" as const, title: "Hook", description: "", content: "c", language: "ts", url: "", tags: [] };

  it("passes the draft to the database so it can use up a credit", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    vi.mocked(createItemInDb).mockResolvedValue({ id: "i1" } as never);

    await createItem(newItem, "draft-1");

    expect(createItemInDb).toHaveBeenCalledWith("u1", expect.objectContaining({ slug: "snippets" }), "draft-1");
  });

  it("ignores a draft id that is empty or absurdly long", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    vi.mocked(createItemInDb).mockResolvedValue({ id: "i1" } as never);

    await createItem(newItem, "");
    await createItem(newItem, "x".repeat(61));

    expect(vi.mocked(createItemInDb).mock.calls.map((call) => call[2])).toEqual([undefined, undefined]);
  });

  it("refuses an oversized paste with a message instead of reaching the database", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    const result = await createItem({ ...newItem, content: "x".repeat(150_001) });
    expect(result).toMatchObject({ success: false, fieldErrors: { content: expect.stringContaining("at most 150,000") } });
    expect(createItemInDb).not.toHaveBeenCalled();
  });
});

describe("suggestItemDetails", () => {
  const suggestion = { type: "snippet" as const, title: "A title", description: "", language: "typescript", tags: ["react"] };
  const freeQuota = { isPro: false, creditsUsed: 0, openDrafts: 0 };
  const now = Date.now();
  const openDraft = { id: "d1", calls: 1, itemId: null, createdAt: new Date(now - 60_000) };

  function signedIn(quota = freeQuota) {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    vi.mocked(checkActionRateLimit).mockResolvedValue({ success: true, remaining: 9, reset: 0 });
    vi.mocked(getAiQuota).mockResolvedValue(quota);
    vi.mocked(suggestWithAi).mockResolvedValue({ ok: true, data: suggestion });
    vi.mocked(startDraft).mockResolvedValue("new-draft");
    vi.mocked(findDraft).mockResolvedValue(null);
  }

  it("refuses when signed out and does nothing", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);
    expect(await suggestItemDetails({ text: "const a = 1;" })).toMatchObject({ success: false, reason: "unauthorized" });
    expect(suggestWithAi).not.toHaveBeenCalled();
  });

  it("refuses blank or oversized text", async () => {
    signedIn();
    expect(await suggestItemDetails({ text: "  \n " })).toMatchObject({ success: false, reason: "invalid" });
    expect(await suggestItemDetails({ text: "x".repeat(150_001) })).toMatchObject({ success: false, reason: "invalid" });
    expect(suggestWithAi).not.toHaveBeenCalled();
  });

  it("stops when the user is over the rate limit", async () => {
    signedIn();
    vi.mocked(checkActionRateLimit).mockResolvedValue({ success: false, remaining: 0, reset: 1 });
    vi.mocked(rateLimitMessage).mockReturnValue("Too many attempts.");
    expect(await suggestItemDetails({ text: "const a = 1;" })).toMatchObject({ success: false, reason: "rate-limited" });
    expect(checkActionRateLimit).toHaveBeenCalledWith("aiSuggest", "u1");
    expect(suggestWithAi).not.toHaveBeenCalled();
  });

  it("starts a draft for a first successful answer and returns it", async () => {
    signedIn();
    expect(await suggestItemDetails({ text: "const a = 1;" })).toEqual({ success: true, data: { suggestion, draftId: "new-draft" } });
    expect(startDraft).toHaveBeenCalledWith("u1");
    expect(addDraftCall).not.toHaveBeenCalled();
  });

  it("allows the fifth item and refuses the sixth", async () => {
    signedIn({ isPro: false, creditsUsed: 4, openDrafts: 0 });
    expect((await suggestItemDetails({ text: "const a = 1;" })).success).toBe(true);

    vi.mocked(suggestWithAi).mockClear();
    signedIn({ isPro: false, creditsUsed: 5, openDrafts: 0 });
    expect(await suggestItemDetails({ text: "const a = 1;" })).toMatchObject({ success: false, reason: "no-credits" });
    expect(suggestWithAi).not.toHaveBeenCalled();
  });

  it("counts open drafts, so abandoned dialogs cannot give unlimited calls", async () => {
    signedIn({ isPro: false, creditsUsed: 3, openDrafts: 2 });
    expect(await suggestItemDetails({ text: "const a = 1;" })).toMatchObject({ success: false, reason: "no-credits" });
  });

  it("never limits a paid user", async () => {
    signedIn({ isPro: true, creditsUsed: 500, openDrafts: 50 });
    expect((await suggestItemDetails({ text: "const a = 1;" })).success).toBe(true);
  });

  it("reuses the dialog's own draft, even with no new credits left", async () => {
    signedIn({ isPro: false, creditsUsed: 5, openDrafts: 0 });
    vi.mocked(findDraft).mockResolvedValue(openDraft);

    expect(await suggestItemDetails({ text: "const a = 1;", draftId: "d1" })).toEqual({
      success: true,
      data: { suggestion, draftId: "d1" },
    });
    expect(addDraftCall).toHaveBeenCalledWith("u1", "d1");
    expect(startDraft).not.toHaveBeenCalled();
  });

  it("stops a draft that used all its calls", async () => {
    signedIn();
    vi.mocked(findDraft).mockResolvedValue({ ...openDraft, calls: 3 });
    expect(await suggestItemDetails({ text: "const a = 1;", draftId: "d1" })).toMatchObject({ success: false, reason: "draft-limit" });
    expect(suggestWithAi).not.toHaveBeenCalled();
  });

  it("treats an unknown, foreign or used draft as no draft", async () => {
    signedIn();
    vi.mocked(findDraft).mockResolvedValue(null);
    expect((await suggestItemDetails({ text: "const a = 1;", draftId: "someone-elses" })).success).toBe(true);
    expect(findDraft).toHaveBeenCalledWith("u1", "someone-elses");
    expect(startDraft).toHaveBeenCalledTimes(1);

    vi.mocked(findDraft).mockResolvedValue({ ...openDraft, itemId: "item-9" });
    await suggestItemDetails({ text: "const a = 1;", draftId: "d1" });
    expect(addDraftCall).not.toHaveBeenCalled();
  });

  it.each(["unavailable", "rate-limited", "failed"] as const)("charges nothing when the AI answers %s", async (reason) => {
    signedIn();
    vi.mocked(suggestWithAi).mockResolvedValue({ ok: false, reason });
    expect(await suggestItemDetails({ text: "const a = 1;" })).toMatchObject({ success: false, reason });
    expect(startDraft).not.toHaveBeenCalled();
    expect(addDraftCall).not.toHaveBeenCalled();
  });

  it("sends a link as an address with the page details, and a forced type as that type", async () => {
    signedIn();
    await suggestItemDetails({
      text: "example.com/docs",
      linkMetadata: { title: "Docs", description: "The docs" },
    });
    expect(suggestWithAi).toHaveBeenLastCalledWith({
      text: "example.com/docs",
      forcedType: undefined,
      link: { url: "https://example.com/docs", title: "Docs", description: "The docs" },
    });

    await suggestItemDetails({ text: "https://example.com", forcedType: "note" });
    expect(suggestWithAi).toHaveBeenLastCalledWith({ text: "https://example.com", forcedType: "note", link: undefined });
  });

  it("reports a failure of its own as failed without throwing", async () => {
    signedIn();
    vi.mocked(getAiQuota).mockRejectedValue(new Error("db down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await suggestItemDetails({ text: "const a = 1;" })).toMatchObject({ success: false, reason: "failed" });
  });
});

describe("deleteItem with a stored file", () => {
  const file = { publicId: "devstash/files/u1/abc.pdf", resourceType: "raw" as const, format: "pdf", mimeType: null, fileName: "a.pdf" };

  it("deletes the asset named by the database row, then the item", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    vi.mocked(getItemFile).mockResolvedValue(file);
    vi.mocked(deleteItemInDb).mockResolvedValue(true);

    expect(await deleteItem("i1")).toEqual({ success: true });
    expect(getItemFile).toHaveBeenCalledWith("u1", "i1");
    expect(deleteAsset).toHaveBeenCalledWith("devstash/files/u1/abc.pdf", "raw");
    expect(deleteItemInDb).toHaveBeenCalledWith("u1", "i1");
  });

  it("keeps the item when the asset cannot be deleted", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    vi.mocked(getItemFile).mockResolvedValue(file);
    vi.mocked(deleteAsset).mockRejectedValue(new Error("cloudinary down"));

    expect((await deleteItem("i1")).success).toBe(false);
    expect(deleteItemInDb).not.toHaveBeenCalled();
  });

  it("does not touch Cloudinary for an item the user does not own", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u2" } } as never);
    vi.mocked(deleteItemInDb).mockResolvedValue(false);

    expect(await deleteItem("i1")).toEqual({ success: false, error: "Item not found." });
    expect(deleteAsset).not.toHaveBeenCalled();
  });
});

describe("createFileItem", () => {
  const input = { kind: "file" as const, publicId: "devstash/files/u1/abc.pdf", title: " Spec ", description: "", tags: ["a"] };
  const asset = {
    publicId: input.publicId,
    secureUrl: "https://res.cloudinary.com/x/raw/authenticated/abc.pdf",
    resourceType: "raw" as const,
    bytes: 1234,
    format: "pdf",
    originalFilename: "Spec.pdf",
  };

  beforeEach(() => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    vi.mocked(getAsset).mockResolvedValue(asset);
    vi.mocked(isFilePublicIdUsed).mockResolvedValue(false);
  });

  it("refuses when signed out", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);
    expect((await createFileItem(input)).success).toBe(false);
    expect(getAsset).not.toHaveBeenCalled();
  });

  it("refuses a public ID outside the user's own folder", async () => {
    const result = await createFileItem({ ...input, publicId: "devstash/files/other-user/abc.pdf" });
    expect(result).toMatchObject({ success: false, error: "That upload was not found." });
    expect(getAsset).not.toHaveBeenCalled();
    expect(createItemInDb).not.toHaveBeenCalled();
  });

  it("refuses an image ID sent as a file", async () => {
    const result = await createFileItem({ ...input, publicId: "devstash/images/u1/abc" });
    expect(result.success).toBe(false);
    expect(createItemInDb).not.toHaveBeenCalled();
  });

  it("refuses an upload that is already attached to an item", async () => {
    vi.mocked(isFilePublicIdUsed).mockResolvedValue(true);
    expect(await createFileItem(input)).toMatchObject({ success: false, error: "That upload is already in use." });
    expect(createItemInDb).not.toHaveBeenCalled();
    expect(deleteAsset).not.toHaveBeenCalled();
  });

  it("stores the metadata Cloudinary reported, not client values", async () => {
    const item = { id: "i1" } as never;
    vi.mocked(createItemInDb).mockResolvedValue(item);

    expect(await createFileItem(input)).toEqual({ success: true, data: item });
    expect(createItemInDb).toHaveBeenCalledWith(
      "u1",
      expect.objectContaining({
        slug: "files",
        contentType: "FILE",
        title: "Spec",
        file: expect.objectContaining({
          publicId: input.publicId,
          resourceType: "raw",
          format: "pdf",
          mimeType: "application/pdf",
          fileName: "Spec.pdf",
          fileSize: 1234,
        }),
      }),
    );
  });

  it("removes the stored file when saving the item fails", async () => {
    vi.mocked(createItemInDb).mockRejectedValue(new Error("db down"));

    expect(await createFileItem(input)).toMatchObject({ success: false });
    expect(deleteAsset).toHaveBeenCalledWith(input.publicId, "raw");
  });

  it("keeps a file that another item turned out to own", async () => {
    vi.mocked(createItemInDb).mockRejectedValue(new Error("unique"));
    vi.mocked(isFilePublicIdUsed).mockResolvedValueOnce(false).mockResolvedValueOnce(true);

    expect((await createFileItem(input)).success).toBe(false);
    expect(deleteAsset).not.toHaveBeenCalled();
  });

  it("reports a missing upload", async () => {
    vi.mocked(getAsset).mockResolvedValue(null);
    expect(await createFileItem(input)).toMatchObject({ success: false, error: "That upload was not found." });
  });
});

describe("setItemFavorite", () => {
  it("refuses when signed out", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);
    expect((await setItemFavorite("i1", true)).success).toBe(false);
    expect(setItemFavoriteInDb).not.toHaveBeenCalled();
  });

  it("favorites the item for the session user", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    vi.mocked(setItemFavoriteInDb).mockResolvedValue(true);
    expect(await setItemFavorite("i1", true)).toEqual({ success: true, data: { isFavorite: true } });
    expect(setItemFavoriteInDb).toHaveBeenCalledWith("u1", "i1", true);
  });

  it("removes the favorite", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    vi.mocked(setItemFavoriteInDb).mockResolvedValue(true);
    expect(await setItemFavorite("i1", false)).toEqual({ success: true, data: { isFavorite: false } });
    expect(setItemFavoriteInDb).toHaveBeenCalledWith("u1", "i1", false);
  });

  it("reports a missing or foreign item as not found", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u2" } } as never);
    vi.mocked(setItemFavoriteInDb).mockResolvedValue(false);
    expect(await setItemFavorite("i1", true)).toEqual({ success: false, error: "Item not found." });
  });

  it("rejects an empty or oversized id without touching the database", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    expect((await setItemFavorite("", true)).success).toBe(false);
    expect((await setItemFavorite("x".repeat(61), true)).success).toBe(false);
    expect(setItemFavoriteInDb).not.toHaveBeenCalled();
  });

  it("answers with a generic error when the database fails", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    vi.mocked(setItemFavoriteInDb).mockRejectedValue(new Error("boom"));
    expect(await setItemFavorite("i1", true)).toEqual({
      success: false,
      error: "Something went wrong. Please try again.",
    });
  });
});
