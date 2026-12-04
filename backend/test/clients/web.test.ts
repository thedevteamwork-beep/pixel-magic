import type dns from "node:dns";
import http from "node:http";
import type { AddressInfo } from "node:net";
import zlib from "node:zlib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createWebFetcher,
  isBlockedAddress,
  WebFetchError,
} from "../../src/clients/web.js";

/** A dns.lookup stand-in: answers from `resolve`, never from real DNS. */
function fakeLookup(
  resolve: (hostname: string) => string | undefined,
): typeof dns.lookup {
  const lookup = (
    hostname: string,
    options: dns.LookupOptions,
    callback: (
      err: NodeJS.ErrnoException | null,
      address: string | dns.LookupAddress[],
      family?: number,
    ) => void,
  ) => {
    const address = resolve(hostname);
    if (address === undefined) {
      const err: NodeJS.ErrnoException = new Error(`ENOTFOUND ${hostname}`);
      err.code = "ENOTFOUND";
      callback(err, "");
      return;
    }
    if (options.all) callback(null, [{ address, family: 4 }]);
    else callback(null, address, 4);
  };
  return lookup as unknown as typeof dns.lookup;
}

const hosts: Record<string, string> = {
  "shop.test": "127.0.0.1",
  "private.test": "10.9.9.9",
};

/** Paths the local server was asked for, in order. */
const requests: Array<{ path: string; headers: http.IncomingHttpHeaders }> = [];
let server: http.Server;
let port: number;

function at(host: string, path: string): string {
  return `http://${host}:${port}${path}`;
}

async function reasonOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (err) {
    if (err instanceof WebFetchError) return err.reason;
    throw err;
  }
  throw new Error("expected a WebFetchError");
}

beforeAll(async () => {
  server = http.createServer((req, res) => {
    const path = req.url ?? "/";
    requests.push({ path, headers: req.headers });
    const redirect = /^\/redirect\/(\d+)$/.exec(path);
    if (redirect) {
      const left = Number(redirect[1]);
      if (left === 0) {
        res.writeHead(200, { "content-type": "text/plain" }).end("done");
      } else {
        res.writeHead(302, { location: `/redirect/${left - 1}` }).end();
      }
      return;
    }
    switch (path) {
      case "/page":
        res
          .writeHead(200, { "content-type": "text/html; charset=utf-8" })
          .end("<html>hello</html>");
        return;
      case "/headers":
        res
          .writeHead(200, { "content-type": "application/json" })
          .end(JSON.stringify(req.headers));
        return;
      case "/to-private":
        res.writeHead(301, { location: at("private.test", "/page") }).end();
        return;
      case "/to-file":
        res.writeHead(302, { location: "file:///etc/passwd" }).end();
        return;
      case "/to-other-port":
        res.writeHead(307, { location: "http://shop.test:1/page" }).end();
        return;
      case "/big":
        res
          .writeHead(200, { "content-type": "text/plain" })
          .end("x".repeat(2000));
        return;
      case "/gzip":
        res
          .writeHead(200, {
            "content-type": "text/html",
            "content-encoding": "gzip",
          })
          .end(zlib.gzipSync("<html>zipped</html>"));
        return;
      case "/br":
        res
          .writeHead(200, {
            "content-type": "text/html",
            "content-encoding": "br",
          })
          .end(zlib.brotliCompressSync("<html>brotli</html>"));
        return;
      case "/gzip-bomb":
        res
          .writeHead(200, {
            "content-type": "text/html",
            "content-encoding": "gzip",
          })
          .end(zlib.gzipSync(Buffer.alloc(1_000_000)));
        return;
      case "/stall":
        return; // never answers
      case "/stall-body":
        res.writeHead(200, { "content-type": "text/plain" });
        res.write("partial");
        return; // never finishes
      default:
        res.writeHead(404, { "content-type": "text/plain" }).end("not found");
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  port = (server.address() as AddressInfo).port;
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("isBlockedAddress", () => {
  it.each([
    "127.0.0.1",
    "10.1.2.3",
    "169.254.169.254",
    "192.168.0.1",
    "172.20.0.1",
    "100.64.0.1",
    "0.0.0.0",
    "224.0.0.1",
    "255.255.255.255",
    "::",
    "::1",
    "fd00::1",
    "fe80::1",
    "fe80::1%eth0",
    "ff02::1",
    "::ffff:127.0.0.1",
    "::ffff:7f00:1",
    "::ffff:169.254.169.254",
    "not-an-ip",
  ])("blocks %s", (ip) => expect(isBlockedAddress(ip)).toBe(true));

  it.each(["93.184.216.34", "2606:4700::1111", "::ffff:93.184.216.34"])(
    "allows %s",
    (ip) => expect(isBlockedAddress(ip)).toBe(false),
  );
});

describe("createWebFetcher", () => {
  const web = () =>
    createWebFetcher({
      lookup: fakeLookup((h) => hosts[h]),
      isBlocked: (ip) => ip === "10.9.9.9",
      allowedPorts: [port],
    });
  const page = { maxBytes: 10_000, accept: "text/html" };

  it("returns a 200 page with its body, content type and final URL", async () => {
    const res = await web().get(at("shop.test", "/page"), page);
    expect(res.url).toBe(at("shop.test", "/page"));
    expect(res.contentType).toBe("text/html; charset=utf-8");
    expect(res.body.toString()).toBe("<html>hello</html>");
  });

  it("sends the caller's Accept and a plain User-Agent", async () => {
    const res = await web().get(at("shop.test", "/headers"), {
      maxBytes: 10_000,
      accept: "image/*",
    });
    const headers = JSON.parse(res.body.toString()) as Record<string, string>;
    expect(headers["accept"]).toBe("image/*");
    expect(headers["user-agent"]).toBe("PixelMagicBot/1.0");
  });

  it("follows relative redirects and reports the final URL", async () => {
    const res = await web().get(at("shop.test", "/redirect/5"), page);
    expect(res.url).toBe(at("shop.test", "/redirect/0"));
    expect(res.body.toString()).toBe("done");
  });

  it("refuses a sixth redirect", async () =>
    expect(
      await reasonOf(web().get(at("shop.test", "/redirect/6"), page)),
    ).toBe("too_many_redirects"));

  it.each(["ftp://shop.test/", "file:///etc/passwd", "not a url"])(
    "refuses %s as bad_url",
    async (url) => expect(await reasonOf(web().get(url, page))).toBe("bad_url"),
  );

  it("refuses a port that isn't allowed", async () =>
    expect(await reasonOf(web().get("http://shop.test:1/page", page))).toBe(
      "bad_url",
    ));

  it("refuses a host that resolves to a blocked address", async () =>
    expect(await reasonOf(web().get(at("private.test", "/page"), page))).toBe(
      "blocked_address",
    ));

  it("refuses a blocked literal IP without connecting", async () =>
    expect(await reasonOf(web().get(at("10.9.9.9", "/page"), page))).toBe(
      "blocked_address",
    ));

  it("refuses a redirect to a blocked address", async () =>
    expect(
      await reasonOf(web().get(at("shop.test", "/to-private"), page)),
    ).toBe("blocked_address"));

  it("re-checks scheme and port on a redirect", async () => {
    expect(await reasonOf(web().get(at("shop.test", "/to-file"), page))).toBe(
      "bad_url",
    );
    expect(
      await reasonOf(web().get(at("shop.test", "/to-other-port"), page)),
    ).toBe("bad_url");
  });

  it("checks the address it connects to on every hop (DNS rebinding)", async () => {
    // The first lookup answers the local server, the next one a blocked address.
    let lookups = 0;
    const rebinding = createWebFetcher({
      lookup: fakeLookup(() => (++lookups === 1 ? "127.0.0.1" : "10.9.9.9")),
      isBlocked: (ip) => ip === "10.9.9.9",
      allowedPorts: [port],
    });
    expect(
      await reasonOf(rebinding.get(at("shop.test", "/redirect/1"), page)),
    ).toBe("blocked_address");
    expect(lookups).toBe(2);
  });

  it("with the default check, refuses loopback by name and by literal IP", async () => {
    const guarded = createWebFetcher({
      lookup: fakeLookup((h) => hosts[h]),
      allowedPorts: [port],
    });
    const before = requests.length;
    expect(await reasonOf(guarded.get(at("shop.test", "/page"), page))).toBe(
      "blocked_address",
    );
    expect(await reasonOf(guarded.get(at("127.0.0.1", "/page"), page))).toBe(
      "blocked_address",
    );
    expect(
      await reasonOf(guarded.get(at("[::ffff:127.0.0.1]", "/page"), page)),
    ).toBe("blocked_address");
    expect(requests.length).toBe(before);
  });

  it("stops reading past maxBytes", async () =>
    expect(
      await reasonOf(
        web().get(at("shop.test", "/big"), { maxBytes: 1000, accept: "*/*" }),
      ),
    ).toBe("too_large"));

  it("decompresses gzip and brotli bodies", async () => {
    const gzip = await web().get(at("shop.test", "/gzip"), page);
    expect(gzip.body.toString()).toBe("<html>zipped</html>");
    const br = await web().get(at("shop.test", "/br"), page);
    expect(br.body.toString()).toBe("<html>brotli</html>");
  });

  it("counts decompressed bytes against maxBytes", async () =>
    expect(
      await reasonOf(
        web().get(at("shop.test", "/gzip-bomb"), {
          maxBytes: 1000,
          accept: "*/*",
        }),
      ),
    ).toBe("too_large"));

  it("turns a non-2xx status into http_status", async () =>
    expect(await reasonOf(web().get(at("shop.test", "/missing"), page))).toBe(
      "http_status",
    ));

  it("times out a server that doesn't answer or doesn't finish", async () => {
    const slow = createWebFetcher({
      lookup: fakeLookup((h) => hosts[h]),
      isBlocked: () => false,
      allowedPorts: [port],
      timeoutMs: 100,
    });
    expect(await reasonOf(slow.get(at("shop.test", "/stall"), page))).toBe(
      "timeout",
    );
    expect(await reasonOf(slow.get(at("shop.test", "/stall-body"), page))).toBe(
      "timeout",
    );
  });
});
