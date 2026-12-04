import { describe, expect, it, vi } from "vitest";

import { fetchPageMetadata, isPrivateIp, isPublicUrl, parseHtmlMetadata } from "@/lib/link-metadata";

const publicHost = async () => [{ address: "93.184.216.34" }];

function htmlResponse(body: string, init: ResponseInit = {}) {
  return new Response(body, { status: 200, headers: { "content-type": "text/html; charset=utf-8" }, ...init });
}

describe("parseHtmlMetadata", () => {
  it("prefers open graph tags and decodes entities", () => {
    const html = `<html><head><title>Fallback &amp; title</title>
      <meta property="og:title" content="Next.js &#8211; The React Framework">
      <meta name="description" content="Plain description">
      <meta property="og:description" content='Rich &quot;description&quot;'>
      <meta property="og:site_name" content="Vercel"></head></html>`;
    expect(parseHtmlMetadata(html)).toEqual({
      title: "Next.js – The React Framework",
      description: 'Rich "description"',
      siteName: "Vercel",
    });
  });

  it("falls back to the title tag and the meta description", () => {
    const html = `<head><title>
      A page   title </title><meta content="About the page" name="description"></head>`;
    expect(parseHtmlMetadata(html)).toEqual({ title: "A page title", description: "About the page", siteName: null });
  });

  it("returns nulls for a page without any", () => {
    expect(parseHtmlMetadata("<html><body>hi</body></html>")).toEqual({ title: null, description: null, siteName: null });
  });
});

describe("isPrivateIp", () => {
  it.each(["127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "0.0.0.0", "100.64.0.1", "::1", "::", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "::ffff:a9fe:a9fe", "::ffff:c0a8:101", "0:0:0:0:0:ffff:7f00:1", "64:ff9b::7f00:1", "64:ff9b::a9fe:a9fe", "2002:7f00:1::", "2002:a9fe:a9fe::1", "::127.0.0.1", "ff02::1"])(
    "treats %s as private",
    (ip) => expect(isPrivateIp(ip)).toBe(true),
  );

  it.each(["93.184.216.34", "8.8.8.8", "172.32.0.1", "2606:4700:4700::1111", "::ffff:5db8:d822", "64:ff9b::5db8:d822", "2002:5db8:d822::1"])("treats %s as public", (ip) =>
    expect(isPrivateIp(ip)).toBe(false),
  );
});

describe("isPublicUrl with IPv6 literals", () => {
  it.each(["http://[::ffff:127.0.0.1]/", "http://[::ffff:169.254.169.254]/", "http://[::ffff:10.0.0.1]/"])(
    "rejects %s (the URL parser rewrites it to hex form)",
    async (url) => expect(await isPublicUrl(url, publicHost)).toBe(false),
  );
});

describe("isPublicUrl", () => {
  it("accepts a public http or https address", async () => {
    expect(await isPublicUrl("https://example.com/page", publicHost)).toBe(true);
    expect(await isPublicUrl("http://example.com", publicHost)).toBe(true);
  });

  it("rejects other schemes, local names and private literals", async () => {
    for (const url of [
      "file:///etc/passwd",
      "ftp://example.com",
      "http://localhost:3000",
      "http://app.localhost",
      "http://printer.local",
      "http://127.0.0.1",
      "http://169.254.169.254/latest/meta-data",
      "http://[::1]/",
      "not a url",
    ]) {
      expect(await isPublicUrl(url, publicHost)).toBe(false);
    }
  });

  it("rejects a name that resolves to a private address, even among public ones", async () => {
    const resolve = async () => [{ address: "93.184.216.34" }, { address: "10.0.0.5" }];
    expect(await isPublicUrl("https://sneaky.example.com", resolve)).toBe(false);
  });

  it("rejects a name that does not resolve", async () => {
    expect(await isPublicUrl("https://nope.example.com", async () => Promise.reject(new Error("ENOTFOUND")))).toBe(false);
  });
});

describe("fetchPageMetadata", () => {
  it("reads the title and description of a page", async () => {
    const doFetch = vi.fn().mockResolvedValue(htmlResponse(`<title>Hello</title><meta name="description" content="World">`));
    const result = await fetchPageMetadata("https://example.com", { fetch: doFetch, resolve: publicHost });
    expect(result).toEqual({ title: "Hello", description: "World", siteName: null });
    expect(doFetch).toHaveBeenCalledWith("https://example.com", expect.objectContaining({ redirect: "manual" }));
  });

  it("refuses a private address without fetching", async () => {
    const doFetch = vi.fn();
    await expect(fetchPageMetadata("http://169.254.169.254/", { fetch: doFetch, resolve: publicHost })).rejects.toThrow();
    expect(doFetch).not.toHaveBeenCalled();
  });

  it("follows a redirect to a public page", async () => {
    const doFetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 301, headers: { location: "/next" } }))
      .mockResolvedValueOnce(htmlResponse("<title>Moved</title>"));
    const result = await fetchPageMetadata("https://example.com/old", { fetch: doFetch, resolve: publicHost });
    expect(result.title).toBe("Moved");
    expect(doFetch).toHaveBeenLastCalledWith("https://example.com/next", expect.anything());
  });

  it("refuses a redirect into a private address", async () => {
    const doFetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { location: "http://127.0.0.1:8080/admin" } }));
    await expect(fetchPageMetadata("https://example.com", { fetch: doFetch, resolve: publicHost })).rejects.toThrow();
    expect(doFetch).toHaveBeenCalledTimes(1);
  });

  it("gives up after too many redirects", async () => {
    const doFetch = vi.fn().mockImplementation(async () => new Response(null, { status: 302, headers: { location: "/again" } }));
    await expect(fetchPageMetadata("https://example.com", { fetch: doFetch, resolve: publicHost })).rejects.toThrow(/redirects/);
  });

  it("rejects pages that are not HTML or answer with an error", async () => {
    const json = vi.fn().mockResolvedValue(new Response("{}", { status: 200, headers: { "content-type": "application/json" } }));
    await expect(fetchPageMetadata("https://example.com/a", { fetch: json, resolve: publicHost })).rejects.toThrow(/HTML/);

    const missing = vi.fn().mockResolvedValue(htmlResponse("nope", { status: 404 }));
    await expect(fetchPageMetadata("https://example.com/b", { fetch: missing, resolve: publicHost })).rejects.toThrow(/404/);
  });

  it("reads only the first 512 KB", async () => {
    const big = `<title>Big</title>${"x".repeat(2 * 1024 * 1024)}`;
    const result = await fetchPageMetadata("https://example.com", {
      fetch: vi.fn().mockResolvedValue(htmlResponse(big)),
      resolve: publicHost,
    });
    expect(result.title).toBe("Big");
  });
});
