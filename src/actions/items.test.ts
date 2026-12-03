import { beforeEach, describe, expect, it, vi } from "vitest";

import { createItem, deleteItem, updateItem } from "@/actions/items";
import { auth } from "@/auth";
import {
  createItem as createItemInDb,
  deleteItem as deleteItemInDb,
  updateItem as updateItemInDb,
} from "@/lib/db/items";

vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/db/items", () => ({ createItem: vi.fn(), updateItem: vi.fn(), deleteItem: vi.fn() }));

const payload = { title: " Hook ", description: "d", content: "c", url: null, language: "ts", tags: ["a"] };

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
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
    );
  });

  it("stores a link as a URL item without content", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
    vi.mocked(createItemInDb).mockResolvedValue({ id: "i1" } as never);

    await createItem({ ...newItem, type: "link", url: "https://example.com" });

    expect(createItemInDb).toHaveBeenCalledWith(
      "u1",
      expect.objectContaining({ slug: "links", contentType: "URL", url: "https://example.com", content: null }),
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
