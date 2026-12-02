import { beforeEach, describe, expect, it, vi } from "vitest";

import { deleteVerificationToken, replaceVerificationToken } from "@/lib/db/verification-tokens";

const mocks = vi.hoisted(() => ({
  executeRaw: vi.fn(),
  findFirst: vi.fn(),
  deleteMany: vi.fn(),
  create: vi.fn(),
}));

vi.mock("@/lib/prisma", () => {
  const verificationToken = {
    findFirst: mocks.findFirst,
    deleteMany: mocks.deleteMany,
    create: mocks.create,
  };
  const tx = { $executeRaw: mocks.executeRaw, verificationToken };
  return {
    prisma: {
      $transaction: (run: (client: typeof tx) => unknown) => run(tx),
      verificationToken,
    },
  };
});

const data = { identifier: "a@example.com", token: "hash", expires: new Date("2026-01-02") };
const newerThan = new Date("2026-01-01");

beforeEach(() => {
  vi.resetAllMocks();
});

describe("replaceVerificationToken", () => {
  it("deletes the older tokens and stores the new one", async () => {
    mocks.findFirst.mockResolvedValue(null);

    expect(await replaceVerificationToken(data, newerThan)).toBe(true);
    expect(mocks.findFirst).toHaveBeenCalledWith({
      where: { identifier: data.identifier, expires: { gt: newerThan } },
      select: { token: true },
    });
    expect(mocks.deleteMany).toHaveBeenCalledWith({ where: { identifier: data.identifier } });
    expect(mocks.create).toHaveBeenCalledWith({ data });
  });

  it("changes nothing when a token was made too recently", async () => {
    mocks.findFirst.mockResolvedValue({ token: "old" });

    expect(await replaceVerificationToken(data, newerThan)).toBe(false);
    expect(mocks.deleteMany).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });
});

describe("deleteVerificationToken", () => {
  it.each([
    [1, true],
    [0, false],
  ])("with %i rows deleted returns %s", async (count, deleted) => {
    mocks.deleteMany.mockResolvedValue({ count });

    expect(await deleteVerificationToken("hash")).toBe(deleted);
  });
});
