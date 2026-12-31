import { lookup as dnsLookup } from "node:dns";
import { request } from "node:https";
import { createGunzip } from "node:zlib";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { HttpStatusError } from "./sourceKit";

/**
 * Reads a web page whose address a user typed. The server must never be steered
 * to its own network, so only https on the default port is allowed, and every
 * address is checked at the moment of connecting, on each redirect too.
 */
const blocked = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15],
  ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) blocked.addSubnet(net, bits, "ipv4");
const globalV6 = new BlockList();
globalV6.addSubnet("2000::", 3, "ipv6");
/** Ranges inside 2000::/3 that wrap or tunnel to another address. */
for (const [net, bits] of [["2001::", 23], ["2001:db8::", 32], ["2002::", 16]] as const) blocked.addSubnet(net, bits, "ipv6");

export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return !blocked.check(address, "ipv4");
  if (family === 6) return globalV6.check(address, "ipv6") && !blocked.check(address, "ipv6");
  return false;
}

const publicLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, "", 0);
    const list = addresses as { address: string; family: number }[];
    if (!list.length || !list.every((a) => isPublicAddress(a.address)))
      return callback(new Error("That address is not on the public internet"), "", 0);
    if (options.all) (callback as (e: null, a: typeof list) => void)(null, list);
    else callback(null, list[0].address, list[0].family);
  });
};

const MAX_BYTES = 3_000_000;
const MAX_REDIRECTS = 4;

function once(url: URL, signal: AbortSignal, maxBytes: number): Promise<{ redirect: string } | { body: string }> {
  return new Promise((resolve, reject) => {
    const req = request(
      url,
      { lookup: publicLookup, signal, agent: false, headers: { "User-Agent": "Hirely/1.0 (+job discovery)", Accept: "text/html, application/xml;q=0.9, text/plain;q=0.8", "Accept-Encoding": "gzip" } },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400 && res.headers.location) {
          res.destroy();
          return resolve({ redirect: res.headers.location });
        }
        if (status !== 200) {
          res.destroy();
          return reject(new HttpStatusError(status, url.host));
        }
        const encoding = res.headers["content-encoding"] ?? "identity";
        if (encoding !== "identity" && encoding !== "gzip") {
          res.destroy();
          return reject(new Error(`${url.host} answered in an unknown encoding`));
        }
        // Sizes are counted after unpacking, so a tiny file cannot unpack into a huge one.
        const body = encoding === "gzip" ? res.pipe(createGunzip()) : res;
        const chunks: Buffer[] = [];
        let size = 0;
        const done = () => resolve({ body: Buffer.concat(chunks).toString("utf8") });
        body.on("data", (chunk: Buffer) => {
          chunks.push(chunk);
          size += chunk.length;
          // The board link is near the top or in an embed, so a cut-off page is still useful.
          if (size >= maxBytes) {
            done();
            body.destroy();
            res.destroy();
          }
        });
        body.on("end", done);
        body.on("error", reject);
        if (body !== res) res.on("error", reject);
      },
    );
    req.on("error", reject);
    req.end();
  });
}

export async function fetchPublicPage(start: URL, { maxBytes = MAX_BYTES, timeoutMs = 12_000 } = {}): Promise<{ url: URL; body: string }> {
  const signal = AbortSignal.timeout(timeoutMs);
  let url = start;
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    const host = url.hostname.replace(/^\[|\]$/g, "");
    if (url.protocol !== "https:" || url.port || url.username || (isIP(host) && !isPublicAddress(host)))
      throw new Error("That address is not allowed");
    const result = await once(url, signal, maxBytes);
    if ("body" in result) return { url, body: result.body };
    url = new URL(result.redirect, url);
  }
  throw new Error("Too many redirects");
}
