import { compare, hash } from "bcryptjs";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { changePassword, deleteAccount } from "@/lib/account";
import { deleteUserById, findUserPasswordHash, setUserPassword } from "@/lib/db/users";

vi.mock("@/lib/db/users", () => ({
  deleteUserById: vi.fn(),
  findUserPasswordHash: vi.fn(),
  setUserPassword: vi.fn(),
}));

beforeEach(() => {
  vi.resetAllMocks();
});

describe("changePassword", () => {
  it("saves a hash of the new password when the current one matches", async () => {
    vi.mocked(findUserPasswordHash).mockResolvedValue(await hash("old-password", 4));

    expect(await changePassword("u1", "old-password", "new-password")).toBe("success");

    const [userId, saved] = vi.mocked(setUserPassword).mock.calls[0];
    expect(userId).toBe("u1");
    expect(await compare("new-password", saved)).toBe(true);
  });

  it("refuses a wrong current password and saves nothing", async () => {
    vi.mocked(findUserPasswordHash).mockResolvedValue(await hash("old-password", 4));

    expect(await changePassword("u1", "guess", "new-password")).toBe("wrong-password");
    expect(setUserPassword).not.toHaveBeenCalled();
  });

  it("refuses a new password equal to the current one", async () => {
    vi.mocked(findUserPasswordHash).mockResolvedValue(await hash("old-password", 4));

    expect(await changePassword("u1", "old-password", "old-password")).toBe("same-password");
    expect(setUserPassword).not.toHaveBeenCalled();
  });

  it("refuses accounts without a password", async () => {
    vi.mocked(findUserPasswordHash).mockResolvedValue(null);

    expect(await changePassword("u1", "x", "new-password")).toBe("no-password");
    expect(setUserPassword).not.toHaveBeenCalled();
  });
});

describe("deleteAccount", () => {
  it("deletes the user by id", async () => {
    await deleteAccount("u1");
    expect(deleteUserById).toHaveBeenCalledWith("u1");
  });
});
