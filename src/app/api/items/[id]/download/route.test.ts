import { beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "@/auth";
import { getItemFile } from "@/lib/db/items";
import { checkRateLimit } from "@/lib/rate-limit";

import { GET } from "./route";

vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/db/items", () => ({ getItemFile: vi.fn() }));
vi.mock("@/lib/rate-limit", async () => {
  const actual = await vi.importActual<typeof import("@/lib/rate-limit")>("@/lib/rate-limit");
  return { ...actual, checkRateLimit: vi.fn() };
});
vi.mock("@/lib/cloudinary", () => ({
  isCloudinaryConfigured: vi.fn(() => true),
  signedAssetUrl: vi.fn(() => "https://res.cloudinary.com/signed"),
}));

const call = (query = "") =>
  GET(new Request(`http://localhost/api/items/i1/download${query}`), { params: Promise.resolve({ id: "i1" }) });

const pdfRef = { publicId: "devstash/files/u1/a.pdf", resourceType: "raw" as const, format: "pdf", mimeType: "application/pdf", fileName: "Spec ü.pdf" };
const svgRef = { publicId: "devstash/images/u1/a", resourceType: "image" as const, format: "svg", mimeType: "image/svg+xml", fileName: "logo.svg" };

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
  vi.mocked(checkRateLimit).mockResolvedValue({ success: true, remaining: 5, reset: 0 });
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("file-bytes", { status: 200, headers: { "content-type": "text/html" } })));
});

describe("GET /api/items/[id]/download", () => {
  it("requires a session", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);
    expect((await call()).status).toBe(401);
  });

  it("looks the file up for the session user only, and answers 404 when there is none", async () => {
    vi.mocked(getItemFile).mockResolvedValue(null);
    expect((await call()).status).toBe(404);
    expect(getItemFile).toHaveBeenCalledWith("u1", "i1");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("streams the file as an attachment with our own content type", async () => {
    vi.mocked(getItemFile).mockResolvedValue(pdfRef);
    const response = await call();

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("file-bytes");
    expect(response.headers.get("Content-Type")).toBe("application/pdf");
    expect(response.headers.get("Content-Disposition")).toContain("attachment");
    expect(response.headers.get("Content-Disposition")).toContain("filename*=UTF-8''Spec%20%C3%BC.pdf");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });

  it("shows an image inline only when asked, with a sandboxing policy", async () => {
    vi.mocked(getItemFile).mockResolvedValue(svgRef);
    const inline = await call("?inline=1");
    expect(inline.headers.get("Content-Disposition")).toContain("inline");
    expect(inline.headers.get("Content-Security-Policy")).toContain("sandbox");
    expect((await call()).headers.get("Content-Disposition")).toContain("attachment");
  });

  it("never shows a non-image inline", async () => {
    vi.mocked(getItemFile).mockResolvedValue(pdfRef);
    expect((await call("?inline=1")).headers.get("Content-Disposition")).toContain("attachment");
  });

  it("reports a file missing from Cloudinary as 404", async () => {
    vi.mocked(getItemFile).mockResolvedValue(pdfRef);
    vi.mocked(fetch).mockResolvedValue(new Response("", { status: 404 }));
    expect((await call()).status).toBe(404);
  });

  it("reports an upstream failure as 502", async () => {
    vi.mocked(getItemFile).mockResolvedValue(pdfRef);
    vi.mocked(fetch).mockResolvedValue(new Response("", { status: 500 }));
    expect((await call()).status).toBe(502);
  });
});
