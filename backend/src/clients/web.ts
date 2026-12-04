import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import { pipeline, type Readable, type Transform } from "node:stream";
import zlib from "node:zlib";

// Fetches user-supplied links (product pages, their photos) and template
// media. The server must never reach a private, loopback, link-local or
// metadata address (169.254.169.254), so every connection's address is checked
// when it is made, on every redirect hop.

export const WEB_TIMEOUT_MS = 10_000;
export const MAX_REDIRECTS = 5;
const USER_AGENT = "PixelMagicBot/1.0";
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

export type WebResponse = { url: string; contentType: string; body: Buffer };

export interface WebFetcher {
  /** GETs `url`; throws WebFetchError, or a network error (DNS, connection, TLS). */
  get(
    url: string,
    p: { maxBytes: number; accept: string },
  ): Promise<WebResponse>;
}

export type WebFetchReason =
  | "bad_url"
  | "blocked_address"
  | "too_large"
  | "http_status"
  | "timeout"
  | "too_many_redirects";

export class WebFetchError extends Error {
  constructor(readonly reason: WebFetchReason) {
    super(`Web fetch failed: ${reason}`);
    this.name = "WebFetchError";
  }
}

const BLOCKED_IPV4: Array<[string, number]> = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
];

const BLOCKED_IPV6: Array<[string, number]> = [
  ["::", 128],
  ["::1", 128],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
];

const blocked = new net.BlockList();
for (const [address, prefix] of BLOCKED_IPV4) {
  blocked.addSubnet(address, prefix, "ipv4");
  // The same range written as IPv4-mapped IPv6 (::ffff:a.b.c.d), so it is
  // checked as IPv4 whichever way it is written.
  blocked.addSubnet(`::ffff:${address}`, 96 + prefix, "ipv6");
}
for (const [address, prefix] of BLOCKED_IPV6) {
  blocked.addSubnet(address, prefix, "ipv6");
}

/** True for addresses the server must not connect to, and for anything that isn't an IP. */
export function isBlockedAddress(ip: string): boolean {
  // Without an IPv6 zone (fe80::1%eth0), which the block list can't read.
  const address = ip.split("%")[0];
  const family = net.isIP(address);
  if (family === 0) return true;
  return blocked.check(address, family === 4 ? "ipv4" : "ipv6");
}

type FetchOptions = {
  lookup: net.LookupFunction;
  isBlocked: (ip: string) => boolean;
  allowedPorts: number[];
  signal: AbortSignal;
};

export function createWebFetcher(
  o: {
    lookup?: typeof dns.lookup;
    isBlocked?: (ip: string) => boolean;
    timeoutMs?: number;
    allowedPorts?: number[];
  } = {},
): WebFetcher {
  const isBlocked = o.isBlocked ?? isBlockedAddress;
  const lookup = guardedLookup(o.lookup ?? dns.lookup, isBlocked);
  const timeoutMs = o.timeoutMs ?? WEB_TIMEOUT_MS;
  const allowedPorts = o.allowedPorts ?? [80, 443];

  return {
    async get(url, p) {
      // One deadline for the whole fetch: every hop and the body.
      const signal = AbortSignal.timeout(timeoutMs);
      const options = { lookup, isBlocked, allowedPorts, signal };
      try {
        let current = checkUrl(url, options);
        for (let redirects = 0; ; redirects++) {
          const hop = await fetchOnce(current, p, options);
          if (hop.kind === "done") return hop.response;
          if (redirects === MAX_REDIRECTS) {
            throw new WebFetchError("too_many_redirects");
          }
          current = checkUrl(hop.location, options, current);
        }
      } catch (err) {
        if (err instanceof WebFetchError) throw err;
        if (signal.aborted) throw new WebFetchError("timeout");
        throw err;
      }
    },
  };
}

/**
 * A lookup for http.request that refuses blocked addresses. The socket
 * connects to the address returned here, so the address checked is the one
 * used, and a DNS answer that changes between requests can't slip through.
 */
function guardedLookup(
  lookup: typeof dns.lookup,
  isBlocked: (ip: string) => boolean,
): net.LookupFunction {
  return (hostname, options, callback) => {
    lookup(hostname, { ...options, all: true }, (err, addresses) => {
      if (err) {
        callback(err, "");
        return;
      }
      // 1. Refuse the host if any of its addresses is blocked.
      if (
        addresses.length === 0 ||
        addresses.some((a) => isBlocked(a.address))
      ) {
        callback(new WebFetchError("blocked_address"), "");
        return;
      }
      // 2. Answer in the form the socket asked for.
      if (options.all) callback(null, addresses);
      else callback(null, addresses[0].address, addresses[0].family);
    });
  };
}

/** Parses `raw` (relative to `base` for a redirect) and checks it before any connection. */
function checkUrl(
  raw: string,
  o: Pick<FetchOptions, "isBlocked" | "allowedPorts">,
  base?: URL,
): URL {
  let url: URL;
  try {
    url = new URL(raw, base);
  } catch {
    throw new WebFetchError("bad_url");
  }
  // 1. Only http and https.
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new WebFetchError("bad_url");
  }
  // 2. Only the allowed ports.
  if (!o.allowedPorts.includes(portOf(url))) {
    throw new WebFetchError("bad_url");
  }
  // 3. A literal IP connects without a lookup, so it is checked here.
  const host = hostOf(url);
  if (net.isIP(host) !== 0 && o.isBlocked(host)) {
    throw new WebFetchError("blocked_address");
  }
  return url;
}

function portOf(url: URL): number {
  if (url.port !== "") return Number(url.port);
  return url.protocol === "https:" ? 443 : 80;
}

/** The hostname without the brackets of an IPv6 literal ([::1]). */
function hostOf(url: URL): string {
  const host = url.hostname;
  return host.startsWith("[") ? host.slice(1, -1) : host;
}

type Hop =
  | { kind: "done"; response: WebResponse }
  | { kind: "redirect"; location: string };

async function fetchOnce(
  url: URL,
  p: { maxBytes: number; accept: string },
  o: FetchOptions,
): Promise<Hop> {
  const res = await send(url, p.accept, o);
  try {
    const status = res.statusCode ?? 0;
    const location = res.headers.location;
    if (REDIRECT_STATUSES.has(status) && location) {
      return { kind: "redirect", location };
    }
    if (status < 200 || status > 299) throw new WebFetchError("http_status");
    const body = await readBody(res, p.maxBytes);
    return {
      kind: "done",
      response: {
        url: url.href,
        contentType: res.headers["content-type"] ?? "",
        body,
      },
    };
  } finally {
    res.destroy();
  }
}

function send(
  url: URL,
  accept: string,
  o: FetchOptions,
): Promise<http.IncomingMessage> {
  const request = url.protocol === "https:" ? https.request : http.request;
  return new Promise((resolve, reject) => {
    const req = request(
      {
        hostname: hostOf(url),
        port: portOf(url),
        path: url.pathname + url.search,
        method: "GET",
        headers: {
          accept,
          "accept-encoding": "gzip, deflate, br",
          "user-agent": USER_AGENT,
        },
        // A new connection every time: a pooled socket would skip the lookup.
        agent: false,
        lookup: o.lookup,
        signal: o.signal,
      },
      resolve,
    );
    req.on("error", reject);
    req.end();
  });
}

/** Reads the (decompressed) body, failing once it is over `maxBytes`. */
async function readBody(
  res: http.IncomingMessage,
  maxBytes: number,
): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of decoded(res)) {
    const buffer = chunk as Buffer;
    size += buffer.length;
    if (size > maxBytes) throw new WebFetchError("too_large");
    chunks.push(buffer);
  }
  return Buffer.concat(chunks);
}

/** The body stream, decompressed when content-encoding asks for it. */
function decoded(res: http.IncomingMessage): Readable {
  const decompressor = decompressorFor(res.headers["content-encoding"]);
  if (decompressor === null) return res;
  // Errors reach the reader through the returned stream.
  return pipeline(res, decompressor, () => {});
}

function decompressorFor(encoding: string | undefined): Transform | null {
  switch (encoding?.trim().toLowerCase()) {
    case "gzip":
    case "x-gzip":
      return zlib.createGunzip();
    case "deflate":
      return zlib.createInflate();
    case "br":
      return zlib.createBrotliDecompress();
    default:
      return null;
  }
}
