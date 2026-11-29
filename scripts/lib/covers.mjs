// SPDX-License-Identifier: Apache-2.0
// Which built-ins owe a cover, and the loopback origin their capture runs on (SPEC §6d, §26).

/*
 * Covers are made by the app's own capture (app/src/capture/entry.ts) in a
 * headless browser, and uploaded through POST /thumb with a maintainer's
 * token, exactly as an editor's browser uploads one. The server stays the
 * only writer: what it checks (an editor of the document, its current
 * version, the capture revision, baseline JPEG within bounds) it checks here
 * too, by being the same request.
 *
 * The capture page cannot load a deployment's documents from another origin
 * (html-to-image reads their stylesheets as rules), so it is served from a
 * loopback origin that also answers /content/ by fetching it from the
 * deployment: every document and the page that captures it share one origin.
 */

import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, sep } from "node:path";

/** Where the capture page is served on the loopback origin; every other path is the deployment's. */
export const CAPTURE_PREFIX = "/__capture/";

/**
 * A deployment origin this may talk to: https anywhere, or http on loopback
 * (a local stack). The token goes to it, so anything else is refused.
 */
export function checkOrigin(origin) {
  let u;
  try {
    u = new URL(String(origin));
  } catch {
    throw new Error(`--origin ${JSON.stringify(origin)} is not a URL`);
  }
  const loopback = ["127.0.0.1", "localhost", "[::1]"].includes(u.hostname);
  if (u.protocol !== "https:" && !(u.protocol === "http:" && loopback)) throw new Error(`--origin must be https (or http on loopback, a local stack), not ${u.origin}`);
  if (u.pathname !== "/" || u.search || u.hash || u.username || u.password) throw new Error(`--origin is an origin alone, like https://example.com, not ${origin}`);
  return u.origin;
}

/**
 * Whether an item's stored cover is missing or stale: the same rule the app
 * applies (`coverOwed` in app/src/thumbs.ts), read off a catalogue item, whose
 * `version` is the version a reader is shown.
 */
export function coverOwed(item, revision) {
  if (!item || typeof item.version !== "string" || !item.version) return false;
  const t = item.thumb;
  return !(t && t.versionId === item.version && t.cover && (t.rev ?? 1) === revision);
}

/**
 * The built-ins that owe a cover, in catalogue order: designs first, as the
 * catalogue publishes them, so a template's card and its design's are
 * captured in the order their pages exist. `only` narrows to named ids.
 */
export function owedCovers(catalogue, revision, { only = null } = {}) {
  const items = Array.isArray(catalogue?.builtIn) ? catalogue.builtIn : [];
  const wanted = only ? new Set(only) : null;
  const owed = items.filter((i) => (!wanted || wanted.has(i.id)) && coverOwed(i, revision));
  return [...owed.filter((i) => i.kind === "design"), ...owed.filter((i) => i.kind !== "design")];
}

/** The /thumb request for one cover, as the app's uploadThumbs sends it. */
export function thumbRequest(origin, { id, version }, bytes, revision) {
  const q = new URLSearchParams({ doc: id, v: version, kind: "cover", sizes: String(bytes), r: String(revision) });
  return `${origin}/thumb?${q}`;
}

/** Where a version's entry is read: the bare version path answers it. */
export function contentBaseOf({ id, version }) {
  return `/content/${encodeURIComponent(id)}/${encodeURIComponent(version)}/`;
}

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".map": "application/json" };

/** Response headers worth passing on from the deployment: what the bytes are, nothing about framing or caching. */
const PASS = ["content-type", "content-length", "last-modified", "etag"];

/**
 * Start the loopback origin: the capture page under CAPTURE_PREFIX from
 * `captureDir`, and every other GET fetched from `origin` (with the token,
 * when there is one, for an item not public). Resolves {url, close}.
 */
export async function startCaptureOrigin({ origin, token = null, captureDir, fetchImpl = fetch }) {
  if (!existsSync(join(captureDir, "capture.html"))) throw new Error(`${captureDir} holds no capture.html: build it with \`npm --prefix app run build:capture\``);
  const root = normalize(captureDir + sep);
  const server = createServer(async (req, res) => {
    try {
      const path = new URL(req.url, "http://x").pathname;
      if (req.method !== "GET" && req.method !== "HEAD") {
        res.writeHead(405).end();
        return;
      }
      if (path.startsWith(CAPTURE_PREFIX)) {
        const file = normalize(join(root, decodeURIComponent(path.slice(CAPTURE_PREFIX.length))));
        if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) {
          res.writeHead(404).end();
          return;
        }
        res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", "cache-control": "no-store" });
        if (req.method === "HEAD") res.end();
        else createReadStream(file).pipe(res);
        return;
      }
      const upstream = await fetchImpl(`${origin}${req.url}`, { headers: token ? { authorization: `Bearer ${token}` } : {}, redirect: "follow" });
      const headers = {};
      for (const h of PASS) {
        const v = upstream.headers.get(h);
        if (v && h !== "content-length") headers[h] = v;
      }
      const body = Buffer.from(await upstream.arrayBuffer());
      headers["content-length"] = String(body.length);
      res.writeHead(upstream.status, headers);
      res.end(req.method === "HEAD" ? undefined : body);
    } catch (err) {
      res.writeHead(502, { "content-type": "text/plain" }).end(String(err?.message ?? err));
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const { port } = server.address();
  return { url: `http://127.0.0.1:${port}`, close: () => new Promise((resolve) => server.close(() => resolve())) };
}

/** How to start a browser: a configured executable, the Playwright cache, then the system Chrome. */
export function browserChoices({ configured = process.env.BIKESHED_CHROME, cached = null, exists = existsSync } = {}) {
  return [
    ...(configured ? [{ via: "BIKESHED_CHROME", executablePath: configured }] : []),
    ...(cached && exists(cached) ? [{ via: "ms-playwright-cache", executablePath: cached }] : []),
    { via: "channel:chrome", channel: "chrome" },
  ];
}
