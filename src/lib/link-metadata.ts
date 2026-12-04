import { lookup as lookupCallback } from "node:dns";
import { lookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import { isIP } from "node:net";
import { Readable } from "node:stream";

import type { LinkMetadata } from "@/lib/item-guess";

const FETCH_TIMEOUT_MS = 3000;
const MAX_BYTES = 512 * 1024;
const MAX_REDIRECTS = 3;
const USER_AGENT = "DevStashLinkPreview/1.0";

// ---------------------------------------------------------------------------
// Reading a page
// ---------------------------------------------------------------------------

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  mdash: "—",
  ndash: "–",
  hellip: "…",
};

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, entity: string) => {
    if (entity[0] === "#") {
      const code = entity[1].toLowerCase() === "x" ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : whole;
    }
    return ENTITIES[entity.toLowerCase()] ?? whole;
  });
}

function clean(text: string | undefined | null): string | null {
  if (!text) return null;
  const value = decodeEntities(text).replace(/\s+/g, " ").trim();
  return value || null;
}

/** The title, description and site name a page declares (open graph, meta tags, `<title>`). */
export function parseHtmlMetadata(html: string): LinkMetadata {
  const head = html.slice(0, 200_000);
  const meta = new Map<string, string>();

  for (const tag of head.match(/<meta\s[^>]*>/gi) ?? []) {
    const attributes = new Map<string, string>();
    for (const match of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      attributes.set(match[1].toLowerCase(), match[2] ?? match[3] ?? "");
    }
    const key = (attributes.get("property") ?? attributes.get("name"))?.toLowerCase();
    const content = attributes.get("content");
    if (key && content !== undefined && !meta.has(key)) meta.set(key, content);
  }

  const titleTag = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(head)?.[1];

  return {
    title: clean(meta.get("og:title") ?? meta.get("twitter:title") ?? titleTag),
    description: clean(meta.get("og:description") ?? meta.get("description") ?? meta.get("twitter:description")),
    siteName: clean(meta.get("og:site_name")),
  };
}

// ---------------------------------------------------------------------------
// Only public addresses
// ---------------------------------------------------------------------------

function isPrivateIpv4(ip: string): boolean {
  const [a, b, c] = ip.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0 && c === 0) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

/** The 16 bytes of an IPv6 address, or null when it cannot be parsed. */
function ipv6Bytes(ip: string): number[] | null {
  let text = ip.toLowerCase().split("%")[0];

  // A dotted IPv4 tail (::ffff:1.2.3.4) becomes two hex groups.
  const tail = /(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(text);
  if (tail) {
    const [a, b, c, d] = tail.slice(1).map(Number);
    if ([a, b, c, d].some((n) => n > 255)) return null;
    text = text.slice(0, tail.index) + ((a << 8) | b).toString(16) + ":" + ((c << 8) | d).toString(16);
  }

  const halves = text.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const rest = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - head.length - rest.length;
  if (halves.length === 2 ? missing < 1 : missing !== 0) return null;

  const groups = [...head, ...(halves.length === 2 ? Array<string>(missing).fill("0") : []), ...rest];
  const bytes: number[] = [];
  for (const group of groups) {
    if (!/^[0-9a-f]{1,4}$/.test(group)) return null;
    const value = parseInt(group, 16);
    bytes.push(value >> 8, value & 0xff);
  }
  return bytes.length === 16 ? bytes : null;
}

/**
 * True for loopback, private, link-local, unspecified, multicast and reserved addresses.
 * An IPv6 address that wraps an IPv4 one (mapped, NAT64, 6to4, compatible) is judged by
 * the IPv4 address inside it, in whatever notation it is written.
 */
export function isPrivateIp(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) return isPrivateIpv4(ip);
  if (version !== 6) return true;

  const bytes = ipv6Bytes(ip);
  if (!bytes) return true;

  const embedded = (offset: number) => bytes.slice(offset, offset + 4).join(".");
  const zeros = (from: number, to: number) => bytes.slice(from, to).every((byte) => byte === 0);

  // ::, ::1 and the IPv4-compatible ::a.b.c.d (0.0.0.x counts as private)
  if (zeros(0, 12)) return isPrivateIpv4(embedded(12));
  // IPv4-mapped ::ffff:0:0/96
  if (zeros(0, 10) && bytes[10] === 0xff && bytes[11] === 0xff) return isPrivateIpv4(embedded(12));
  // NAT64 64:ff9b::/96
  if (bytes[0] === 0x00 && bytes[1] === 0x64 && bytes[2] === 0xff && bytes[3] === 0x9b && zeros(4, 12)) {
    return isPrivateIpv4(embedded(12));
  }
  // 6to4 2002::/16 carries the IPv4 address in bytes 2-5
  if (bytes[0] === 0x20 && bytes[1] === 0x02) return isPrivateIpv4(embedded(2));

  return (
    (bytes[0] & 0xfe) === 0xfc || // fc00::/7 unique local
    (bytes[0] === 0xfe && (bytes[1] & 0xc0) === 0x80) || // fe80::/10 link-local
    bytes[0] === 0xff // multicast
  );
}

type Lookup = (hostname: string) => Promise<{ address: string }[]>;

const dnsLookup: Lookup = (hostname) => lookup(hostname, { all: true });

/** True when the address is http or https and its host resolves only to public addresses. */
export async function isPublicUrl(input: string, resolve: Lookup = dnsLookup): Promise<boolean> {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return false;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;

  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    return false;
  }
  if (isIP(host)) return !isPrivateIp(host);

  try {
    const addresses = await resolve(host);
    return addresses.length > 0 && addresses.every(({ address }) => !isPrivateIp(address));
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Fetching
// ---------------------------------------------------------------------------

/**
 * A fetch whose connection can only go to a public address. The addresses the host
 * resolves to are checked at connect time, by the same lookup that picks the one
 * to connect to, so a name that answers differently a second time cannot reach
 * a private address (DNS rebinding). IP literals are checked by isPublicUrl.
 */
function guardedLookup(
  hostname: string,
  options: { all?: boolean; family?: number },
  callback: (error: Error | null, address?: string | { address: string; family: number }[], family?: number) => void,
) {
  lookupCallback(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error);
    if (addresses.length === 0 || addresses.some(({ address }) => isPrivateIp(address))) {
      return callback(new Error("The address is not public."));
    }
    if (options.all) return callback(null, addresses);
    return callback(null, addresses[0].address, addresses[0].family);
  });
}

const guardedFetch: typeof fetch = (input, init) =>
  new Promise<Response>((resolve, reject) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    const signal = init?.signal ?? undefined;
    const headers = Object.fromEntries(new Headers(init?.headers).entries());
    const client = url.protocol === "https:" ? https : http;

    const request = client.request(
      url,
      { method: "GET", headers, lookup: guardedLookup as never, signal },
      (message) => {
        const responseHeaders = new Headers();
        for (const [name, value] of Object.entries(message.headers)) {
          if (Array.isArray(value)) value.forEach((entry) => responseHeaders.append(name, entry));
          else if (value !== undefined) responseHeaders.set(name, value);
        }
        const status = message.statusCode ?? 502;
        const body = status >= 300 && status < 400 ? null : (Readable.toWeb(message) as ReadableStream<Uint8Array>);
        if (!body) message.resume();
        resolve(new Response(body, { status, headers: responseHeaders }));
      },
    );
    request.on("error", reject);
    request.end();
  });

interface FetchDeps {
  fetch?: typeof fetch;
  resolve?: Lookup;
}

async function readLimited(response: Response): Promise<string> {
  if (!response.body) return "";

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let bytes = 0;

  while (bytes < MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    text += decoder.decode(value, { stream: true });
  }
  await reader.cancel().catch(() => {});
  return text;
}

/**
 * Fetches a page and reads its title and description. Every address, including each redirect,
 * must be public. Gives up after 3 seconds, reads at most 512 KB and accepts only HTML.
 * Throws when the page cannot be read.
 */
export async function fetchPageMetadata(url: string, deps: FetchDeps = {}): Promise<LinkMetadata> {
  const doFetch = deps.fetch ?? guardedFetch;
  const signal = AbortSignal.timeout(FETCH_TIMEOUT_MS);

  let current = url;
  for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
    if (!(await isPublicUrl(current, deps.resolve))) throw new Error("The address is not public.");

    const response = await doFetch(current, {
      redirect: "manual",
      signal,
      headers: { "user-agent": USER_AGENT, accept: "text/html,application/xhtml+xml" },
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new Error("Redirect without a location.");
      current = new URL(location, current).toString();
      continue;
    }

    if (!response.ok) throw new Error(`The page answered ${response.status}.`);
    const type = response.headers.get("content-type") ?? "";
    if (!/text\/html|application\/xhtml\+xml/i.test(type)) throw new Error("The page is not HTML.");

    return parseHtmlMetadata(await readLimited(response));
  }

  throw new Error("Too many redirects.");
}
