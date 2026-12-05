import { beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "@/auth";
import { createCollection, isCollectionNameTaken } from "@/lib/db/collections";
import { checkRateLimit } from "@/lib/rate-limit";

import { POST } from "./route";

vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/db/collections", () => ({ createCollection: vi.fn(), isCollectionNameTaken: vi.fn() }));
vi.mock("@/lib/rate-limit", async () => {
  const actual = await vi.importActual<typeof import("@/lib/rate-limit")>("@/lib/rate-limit");
  return { ...actual, checkRateLimit: vi.fn() };
});

const call = (body: unknown) =>
  POST(
    new Request("http://localhost/api/collections", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
  vi.mocked(checkRateLimit).mockResolvedValue({ success: true, remaining: 5, reset: 0 });
});

describe("POST /api/collections", () => {
  it("requires a session", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);
    expect((await call({ name: "A" })).status).toBe(401);
    expect(createCollection).not.toHaveBeenCalled();
  });

  it("is rate limited", async () => {
    vi.mocked(checkRateLimit).mockResolvedValue({ success: false, remaining: 0, reset: Date.now() + 60_000 });
    expect((await call({ name: "A" })).status).toBe(429);
  });

  it("rejects a body that is not JSON", async () => {
    expect((await call("nope")).status).toBe(400);
  });

  it("returns field errors for an invalid body", async () => {
    const response = await call({ name: " " });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ success: false, fieldErrors: { name: "Name is required." } });
  });

  it("creates the collection for the session user, ignoring any userId in the body", async () => {
    const created = { id: "c1", name: "A" };
    vi.mocked(createCollection).mockResolvedValue(created as never);
    const response = await call({ name: " A ", description: "d", userId: "other" });
    expect(response.status).toBe(201);
    expect(createCollection).toHaveBeenCalledWith("u1", { name: "A", description: "d", itemIds: [] });
    expect(await response.json()).toEqual({ success: true, data: created });
  });

  it("answers 409 and does not create when the user already has that name", async () => {
    vi.mocked(isCollectionNameTaken).mockResolvedValue(true);
    const response = await call({ name: " React " });
    expect(response.status).toBe(409);
    expect(isCollectionNameTaken).toHaveBeenCalledWith("u1", "React");
    expect(createCollection).not.toHaveBeenCalled();
    expect(await response.json()).toMatchObject({
      success: false,
      fieldErrors: { name: "You already have a collection with this name." },
    });
  });

  it("passes the chosen item ids on, without duplicates", async () => {
    vi.mocked(createCollection).mockResolvedValue({ id: "c1" } as never);
    await call({ name: "A", itemIds: ["i1", "i2", "i1"] });
    expect(createCollection).toHaveBeenCalledWith("u1", { name: "A", description: null, itemIds: ["i1", "i2"] });
  });

  it("answers 500 when saving fails", async () => {
    vi.mocked(createCollection).mockRejectedValue(new Error("db"));
    expect((await call({ name: "A" })).status).toBe(500);
  });
});
