import { beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "@/auth";
import { deleteAsset, uploadAsset } from "@/lib/cloudinary";
import { isFilePublicIdUsed } from "@/lib/db/items";
import { checkRateLimit } from "@/lib/rate-limit";

import { DELETE, POST } from "./route";

vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/db/items", () => ({ isFilePublicIdUsed: vi.fn() }));
vi.mock("@/lib/rate-limit", async () => {
  const actual = await vi.importActual<typeof import("@/lib/rate-limit")>("@/lib/rate-limit");
  return { ...actual, checkRateLimit: vi.fn() };
});
vi.mock("@/lib/cloudinary", async () => {
  const actual = await vi.importActual<typeof import("@/lib/cloudinary")>("@/lib/cloudinary");
  return { ...actual, uploadAsset: vi.fn(), deleteAsset: vi.fn(), isCloudinaryConfigured: vi.fn(() => true) };
});

function uploadRequest(kind: string, file: File | null) {
  const form = new FormData();
  form.set("kind", kind);
  if (file) form.set("file", file);
  return new Request("http://localhost/api/upload", { method: "POST", body: form });
}

const pdf = () => new File(["%PDF-1.7 hello"], "Spec.pdf", { type: "application/pdf" });

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
  vi.mocked(checkRateLimit).mockResolvedValue({ success: true, remaining: 5, reset: 0 });
  vi.mocked(uploadAsset).mockResolvedValue({
    publicId: "devstash/files/u1/abc.pdf",
    secureUrl: "https://res.cloudinary.com/x",
    resourceType: "raw",
    bytes: 14,
    format: "pdf",
    originalFilename: "Spec.pdf",
  });
});

describe("POST /api/upload", () => {
  it("requires a session", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);
    expect((await POST(uploadRequest("file", pdf()))).status).toBe(401);
    expect(uploadAsset).not.toHaveBeenCalled();
  });

  it("answers 429 when rate limited", async () => {
    vi.mocked(checkRateLimit).mockResolvedValue({ success: false, remaining: 0, reset: Date.now() + 60_000 });
    const response = await POST(uploadRequest("file", pdf()));
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBeTruthy();
  });

  it("uploads a valid file as the session user and returns no URL", async () => {
    const response = await POST(uploadRequest("file", pdf()));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(uploadAsset).toHaveBeenCalledWith(expect.objectContaining({ userId: "u1", kind: "file", extension: "pdf", fileName: "Spec.pdf" }));
    expect(body.data).toEqual({
      kind: "file",
      publicId: "devstash/files/u1/abc.pdf",
      fileName: "Spec.pdf",
      fileSize: 14,
      format: "pdf",
      mimeType: "application/pdf",
    });
    expect(JSON.stringify(body)).not.toContain("cloudinary.com");
  });

  it("rejects a disallowed extension", async () => {
    const response = await POST(uploadRequest("file", new File(["x"], "run.exe", { type: "" })));
    expect(response.status).toBe(400);
    expect(uploadAsset).not.toHaveBeenCalled();
  });

  it("rejects content that does not match the extension", async () => {
    const fake = new File(["<html>not a png</html>"], "pic.png", { type: "image/png" });
    expect((await POST(uploadRequest("image", fake))).status).toBe(400);
    expect(uploadAsset).not.toHaveBeenCalled();
  });

  it("rejects an unknown kind and a missing file", async () => {
    expect((await POST(uploadRequest("video", pdf()))).status).toBe(400);
    expect((await POST(uploadRequest("file", null))).status).toBe(400);
  });

  it("reports a Cloudinary failure without details", async () => {
    vi.mocked(uploadAsset).mockRejectedValue(new Error("secret detail"));
    const response = await POST(uploadRequest("file", pdf()));
    expect(response.status).toBe(502);
    expect(JSON.stringify(await response.json())).not.toContain("secret detail");
  });
});

describe("DELETE /api/upload", () => {
  const deleteRequest = (publicId: unknown) =>
    new Request("http://localhost/api/upload", { method: "DELETE", body: JSON.stringify({ publicId }) });

  it("removes an unattached upload in the user's folder", async () => {
    vi.mocked(isFilePublicIdUsed).mockResolvedValue(false);
    const response = await DELETE(deleteRequest("devstash/files/u1/abc.pdf"));
    expect(response.status).toBe(200);
    expect(deleteAsset).toHaveBeenCalledWith("devstash/files/u1/abc.pdf", "raw");
  });

  it("never touches another user's file", async () => {
    expect((await DELETE(deleteRequest("devstash/files/u2/abc.pdf"))).status).toBe(404);
    expect(deleteAsset).not.toHaveBeenCalled();
  });

  it("refuses a file that belongs to an item", async () => {
    vi.mocked(isFilePublicIdUsed).mockResolvedValue(true);
    expect((await DELETE(deleteRequest("devstash/files/u1/abc.pdf"))).status).toBe(409);
    expect(deleteAsset).not.toHaveBeenCalled();
  });
});
