import { describe, expect, it } from "vitest";

import { buildPublicId, cleanFileName, kindOfPublicId, userUploadPrefix } from "@/lib/cloudinary";

describe("buildPublicId", () => {
  it("puts uploads in the user's folder with a unique ID", () => {
    const a = buildPublicId("u1", "image", "png");
    const b = buildPublicId("u1", "image", "png");
    expect(a.startsWith("devstash/images/u1/")).toBe(true);
    expect(a).not.toBe(b);
    expect(a).not.toMatch(/\./);
  });
  it("keeps the extension for raw files", () => {
    expect(buildPublicId("u1", "file", "pdf")).toMatch(/^devstash\/files\/u1\/[0-9a-f-]+\.pdf$/);
  });
});

describe("kindOfPublicId", () => {
  it("recognises the user's own uploads", () => {
    expect(kindOfPublicId("u1", buildPublicId("u1", "image", "png"))).toBe("image");
    expect(kindOfPublicId("u1", buildPublicId("u1", "file", "txt"))).toBe("file");
  });
  it("rejects another user's, nested, traversing and foreign IDs", () => {
    expect(kindOfPublicId("u1", buildPublicId("u2", "file", "txt"))).toBeNull();
    expect(kindOfPublicId("u1", `${userUploadPrefix("u1", "file")}a/b.txt`)).toBeNull();
    expect(kindOfPublicId("u1", `${userUploadPrefix("u1", "file")}..%2F..`)).toBeNull();
    expect(kindOfPublicId("u1", "devstash/files/u1/../u2/x.txt")).toBeNull();
    expect(kindOfPublicId("u1", "other/folder/x")).toBeNull();
    expect(kindOfPublicId("u1", "")).toBeNull();
  });
  it("does not let a user ID that starts with another's match", () => {
    expect(kindOfPublicId("u1", "devstash/files/u12/x.txt")).toBeNull();
  });
});

describe("cleanFileName", () => {
  it("drops paths and control or reserved characters", () => {
    expect(cleanFileName("C:\\Users\\me\\spec.pdf")).toBe("spec.pdf");
    expect(cleanFileName("../../etc/passwd")).toBe("passwd");
    expect(cleanFileName('a<b>"c".txt')).toBe("abc.txt");
    expect(cleanFileName("")).toBe("file");
  });
  it("bounds the length", () => {
    expect(cleanFileName("x".repeat(500) + ".txt").length).toBeLessThanOrEqual(200);
  });
});
