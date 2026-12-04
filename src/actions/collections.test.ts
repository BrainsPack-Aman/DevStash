import { beforeEach, describe, expect, it, vi } from "vitest";

import { deleteCollection, updateCollection } from "@/actions/collections";
import { auth } from "@/auth";
import { deleteCollection as deleteCollectionInDb, updateCollection as updateCollectionInDb } from "@/lib/db/collections";

vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/db/collections", () => ({ updateCollection: vi.fn(), deleteCollection: vi.fn() }));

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
