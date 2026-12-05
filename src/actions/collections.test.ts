import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  addItemsToCollection,
  deleteCollection,
  getItemOptions,
  removeItemFromCollection,
  setCollectionFavorite,
  updateCollection,
} from "@/actions/collections";
import { auth } from "@/auth";
import {
  addItemsToCollection as addItemsToCollectionInDb,
  deleteCollection as deleteCollectionInDb,
  listItemOptions,
  removeItemFromCollection as removeItemFromCollectionInDb,
  setCollectionFavorite as setCollectionFavoriteInDb,
  updateCollection as updateCollectionInDb,
  isCollectionNameTaken,
} from "@/lib/db/collections";

vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/db/collections", () => ({
  updateCollection: vi.fn(),
  isCollectionNameTaken: vi.fn(),
  deleteCollection: vi.fn(),
  addItemsToCollection: vi.fn(),
  removeItemFromCollection: vi.fn(),
  listItemOptions: vi.fn(),
  setCollectionFavorite: vi.fn(),
}));

const signedIn = () => vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("updateCollection", () => {
  it("refuses when signed out", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);
    const result = await updateCollection("c1", { name: "A", description: "" });
    expect(result.success).toBe(false);
    expect(updateCollectionInDb).not.toHaveBeenCalled();
  });

  it("returns field errors for an empty name without touching the database", async () => {
    signedIn();
    const result = await updateCollection("c1", { name: " ", description: "" });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.fieldErrors?.name).toBeDefined();
    expect(updateCollectionInDb).not.toHaveBeenCalled();
  });

  it("saves the trimmed values for the session user", async () => {
    signedIn();
    vi.mocked(updateCollectionInDb).mockResolvedValue({ id: "c1" } as never);
    const result = await updateCollection("c1", { name: " New ", description: " " });
    expect(result.success).toBe(true);
    expect(updateCollectionInDb).toHaveBeenCalledWith("u1", "c1", { name: "New", description: null });
  });

  it("refuses a name another collection of the user already has", async () => {
    signedIn();
    vi.mocked(isCollectionNameTaken).mockResolvedValue(true);
    const result = await updateCollection("c1", { name: "React", description: "" });
    expect(result).toMatchObject({ success: false, fieldErrors: { name: "You already have a collection with this name." } });
    expect(isCollectionNameTaken).toHaveBeenCalledWith("u1", "React", "c1");
    expect(updateCollectionInDb).not.toHaveBeenCalled();
  });

  it("reports a collection that is not the user's as not found", async () => {
    signedIn();
    vi.mocked(updateCollectionInDb).mockResolvedValue(null);
    expect(await updateCollection("c9", { name: "A", description: "" })).toEqual({
      success: false,
      error: "Collection not found.",
    });
  });

  it("answers a database failure with an error", async () => {
    signedIn();
    vi.mocked(updateCollectionInDb).mockRejectedValue(new Error("db"));
    expect((await updateCollection("c1", { name: "A", description: "" })).success).toBe(false);
  });
});

describe("deleteCollection", () => {
  it("refuses when signed out", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);
    expect((await deleteCollection("c1")).success).toBe(false);
    expect(deleteCollectionInDb).not.toHaveBeenCalled();
  });

  it("deletes for the session user", async () => {
    signedIn();
    vi.mocked(deleteCollectionInDb).mockResolvedValue(true);
    expect(await deleteCollection("c1")).toEqual({ success: true });
    expect(deleteCollectionInDb).toHaveBeenCalledWith("u1", "c1");
  });

  it("reports a collection that is not the user's as not found", async () => {
    signedIn();
    vi.mocked(deleteCollectionInDb).mockResolvedValue(false);
    expect(await deleteCollection("c9")).toEqual({ success: false, error: "Collection not found." });
  });

  it("answers a database failure with an error", async () => {
    signedIn();
    vi.mocked(deleteCollectionInDb).mockRejectedValue(new Error("db"));
    expect((await deleteCollection("c1")).success).toBe(false);
  });
});

describe("addItemsToCollection", () => {
  it("refuses when signed out", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);
    expect((await addItemsToCollection("c1", ["i1"])).success).toBe(false);
    expect(addItemsToCollectionInDb).not.toHaveBeenCalled();
  });

  it("refuses an empty choice without touching the database", async () => {
    signedIn();
    expect(await addItemsToCollection("c1", [])).toEqual({ success: false, error: "Choose at least one item." });
    expect(addItemsToCollectionInDb).not.toHaveBeenCalled();
  });

  it("adds de-duplicated ids for the session user", async () => {
    signedIn();
    vi.mocked(addItemsToCollectionInDb).mockResolvedValue(2);
    expect(await addItemsToCollection("c1", ["i1", "i2", "i1"])).toEqual({ success: true, added: 2 });
    expect(addItemsToCollectionInDb).toHaveBeenCalledWith("u1", "c1", ["i1", "i2"]);
  });

  it("reports a collection that is not the user's as not found", async () => {
    signedIn();
    vi.mocked(addItemsToCollectionInDb).mockResolvedValue(null);
    expect(await addItemsToCollection("c9", ["i1"])).toEqual({ success: false, error: "Collection not found." });
  });

  it("answers a database failure with an error", async () => {
    signedIn();
    vi.mocked(addItemsToCollectionInDb).mockRejectedValue(new Error("db"));
    expect((await addItemsToCollection("c1", ["i1"])).success).toBe(false);
  });
});

describe("removeItemFromCollection", () => {
  it("refuses when signed out", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);
    expect((await removeItemFromCollection("c1", "i1")).success).toBe(false);
    expect(removeItemFromCollectionInDb).not.toHaveBeenCalled();
  });

  it("removes for the session user", async () => {
    signedIn();
    vi.mocked(removeItemFromCollectionInDb).mockResolvedValue(true);
    expect(await removeItemFromCollection("c1", "i1")).toEqual({ success: true });
    expect(removeItemFromCollectionInDb).toHaveBeenCalledWith("u1", "c1", "i1");
  });

  it("reports a collection that is not the user's as not found", async () => {
    signedIn();
    vi.mocked(removeItemFromCollectionInDb).mockResolvedValue(false);
    expect(await removeItemFromCollection("c9", "i1")).toEqual({ success: false, error: "Collection not found." });
  });

  it("answers a database failure with an error", async () => {
    signedIn();
    vi.mocked(removeItemFromCollectionInDb).mockRejectedValue(new Error("db"));
    expect((await removeItemFromCollection("c1", "i1")).success).toBe(false);
  });
});

describe("getItemOptions", () => {
  it("refuses when signed out", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);
    expect((await getItemOptions()).success).toBe(false);
  });

  it("returns the options for the session user", async () => {
    signedIn();
    vi.mocked(listItemOptions).mockResolvedValue([{ id: "i1" }] as never);
    expect(await getItemOptions("c1")).toEqual({ success: true, data: [{ id: "i1" }] });
    expect(listItemOptions).toHaveBeenCalledWith("u1", "c1");
  });

  it("reports a collection that is not the user's as not found", async () => {
    signedIn();
    vi.mocked(listItemOptions).mockResolvedValue(null);
    expect(await getItemOptions("c9")).toEqual({ success: false, error: "Collection not found." });
  });
});

describe("setCollectionFavorite", () => {
  it("refuses when signed out", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);
    expect((await setCollectionFavorite("c1", true)).success).toBe(false);
    expect(setCollectionFavoriteInDb).not.toHaveBeenCalled();
  });

  it("favorites and unfavorites for the session user", async () => {
    signedIn();
    vi.mocked(setCollectionFavoriteInDb).mockResolvedValue(true);
    expect(await setCollectionFavorite("c1", true)).toEqual({ success: true, data: { isFavorite: true } });
    expect(await setCollectionFavorite("c1", false)).toEqual({ success: true, data: { isFavorite: false } });
    expect(setCollectionFavoriteInDb).toHaveBeenNthCalledWith(1, "u1", "c1", true);
    expect(setCollectionFavoriteInDb).toHaveBeenNthCalledWith(2, "u1", "c1", false);
  });

  it("reports a missing or foreign collection as not found", async () => {
    signedIn();
    vi.mocked(setCollectionFavoriteInDb).mockResolvedValue(false);
    expect(await setCollectionFavorite("c9", true)).toEqual({ success: false, error: "Collection not found." });
  });

  it("rejects an empty or oversized id without touching the database", async () => {
    signedIn();
    expect((await setCollectionFavorite("", true)).success).toBe(false);
    expect((await setCollectionFavorite("x".repeat(61), true)).success).toBe(false);
    expect(setCollectionFavoriteInDb).not.toHaveBeenCalled();
  });

  it("answers with a generic error when the database fails", async () => {
    signedIn();
    vi.mocked(setCollectionFavoriteInDb).mockRejectedValue(new Error("boom"));
    expect(await setCollectionFavorite("c1", true)).toEqual({
      success: false,
      error: "Something went wrong. Please try again.",
    });
  });
});
