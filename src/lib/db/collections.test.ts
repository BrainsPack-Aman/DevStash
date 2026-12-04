import { describe, expect, it, vi } from "vitest";

const { prisma } = vi.hoisted(() => ({ prisma: { collection: { create: vi.fn() } } }));
vi.mock("@/lib/prisma", () => ({ prisma }));

import { createCollection } from "./collections";

describe("createCollection", () => {
  it("saves the collection for the given user and returns an empty dashboard collection", async () => {
    prisma.collection.create.mockResolvedValue({
      id: "c1",
      name: "React",
      description: null,
      isFavorite: false,
      updatedAt: new Date("2026-01-01T00:00:00Z"),
    });

    const result = await createCollection("u1", { name: "React", description: null });

    expect(prisma.collection.create).toHaveBeenCalledWith({
      data: { userId: "u1", name: "React", description: null },
    });
    expect(result).toMatchObject({ id: "c1", description: "", itemCount: 0, types: [], primaryType: null });
  });
});
