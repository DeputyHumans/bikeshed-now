#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Takes the still of a design's live piece from the piece itself, so the picture and the script show the same thing (SPEC §25).
//
// Usage: node tools/capture-live-still.mjs <page in a bundle> <selector> <width> <height> <out.png> [--at=0.99,0.01] [--on=<event>]
//
// The page is the component's own, such as components/lock/lock.html. The piece is woken by a press that moves nothing, --at a
// share of its width and height, and photographed at rest on clear ground at twice <width> by <height>. A piece that would be
// changed by a press is sent an event of its own by name, which --on gives.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { chromium } from "playwright-core";

const [page, selector, width, height, out] = process.argv.slice(2);
if (!out) { console.error("usage: node tools/capture-live-still.mjs <page in a bundle> <selector> <width> <height> <out.png> [--at=0.99,0.01] [--on=<event>]"); process.exit(2); }
const [across, down] = (process.argv.find((v) => v.startsWith("--at="))?.slice(5) ?? "0.99,0.01").split(",").map(Number);
const event = process.argv.find((v) => v.startsWith("--on="))?.slice(5);
const root = resolve(dirname(page), "../..");
const KINDS = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const server = createServer(async (q, r) => {
  const file = join(root, normalize(decodeURIComponent(new URL(q.url, "http://x").pathname)));
  try { const body = await readFile(file); r.writeHead(200, { "content-type": KINDS[extname(file)] ?? "application/octet-stream" }); r.end(body); } catch { r.writeHead(404); r.end(); }
}).listen(0, "127.0.0.1");
await new Promise((done) => server.once("listening", done));
const browser = await chromium.launch({ args: ["--enable-gpu", ...(process.platform === "darwin" ? ["--use-angle=metal"] : [])] });
try {
  const tab = await browser.newPage({ viewport: { width: Math.ceil(+width), height: Math.ceil(+height) + 40 }, deviceScaleFactor: 2 });
  await tab.goto(`http://127.0.0.1:${server.address().port}/${resolve(page).slice(root.length + 1)}`);
  await tab.addStyleTag({ content: `html, body { margin: 0 !important; padding: 0 !important; background: none !important } ${selector} { position: fixed !important; inset: 0 auto auto 0 !important; margin: 0 !important; width: ${width}px !important; height: ${height}px !important; max-width: none !important; aspect-ratio: auto !important; background: none !important; border-radius: 0 !important } ${selector} > :not(canvas) { visibility: hidden !important }` });
  await tab.waitForTimeout(400);
  if (event) await tab.locator(selector).evaluate((e, name) => { e.dispatchEvent(new Event(name)); }, event);
  else { await tab.mouse.move(+width * across, +height * down); await tab.mouse.down(); }
  await tab.waitForSelector(`${selector}[data-live]`, { timeout: 15_000 });
  await tab.waitForTimeout(1200);
  await tab.screenshot({ path: out, omitBackground: true, clip: { x: 0, y: 0, width: +width, height: +height } });
  console.log(`${out}: ${2 * width} x ${2 * height}`);
} finally {
  await browser.close();
  server.close();
}
