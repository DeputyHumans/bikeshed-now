// SPDX-License-Identifier: Apache-2.0
// Covers captured by the operator: which built-ins owe one, the request that uploads it, and the loopback origin (SPEC §6d, §26).

import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { CAPTURE_PREFIX, browserChoices, checkOrigin, contentBaseOf, coverOwed, owedCovers, startCaptureOrigin, thumbRequest } from "../scripts/lib/covers.mjs";

const ROOT = new URL("..", import.meta.url);
const read = (rel) => readFileSync(new URL(rel, ROOT), "utf8");

test("an origin the token may go to: https, or http on loopback, and an origin alone", () => {
  assert.equal(checkOrigin("https://example.com"), "https://example.com");
  assert.equal(checkOrigin("http://127.0.0.1:31855"), "http://127.0.0.1:31855");
  assert.equal(checkOrigin("http://localhost:5050/"), "http://localhost:5050");
  for (const bad of ["http://example.com", "ftp://127.0.0.1", "https://example.com/app", "https://example.com/?x=1", "https://user:pw@example.com", "not a url"]) {
    assert.throws(() => checkOrigin(bad), /--origin/, bad);
  }
});

test("a cover is owed when none is stored, or the stored one is another version's or an older capture's", () => {
  const item = (thumb, version = "v3") => ({ id: "x", kind: "template", version, ...(thumb ? { thumb } : {}) });
  assert.equal(coverOwed(item(null), 4), true);
  assert.equal(coverOwed(item({ versionId: "v2", rev: 4, cover: "k" }), 4), true);
  assert.equal(coverOwed(item({ versionId: "v3", rev: 3, cover: "k" }), 4), true);
  assert.equal(coverOwed(item({ versionId: "v3", cover: "k" }), 4), true, "no rev is the first capture, rev 1");
  assert.equal(coverOwed(item({ versionId: "v3", rev: 4 }), 4), true, "slides alone are no cover");
  assert.equal(coverOwed(item({ versionId: "v3", rev: 4, cover: "k" }), 4), false);
  assert.equal(coverOwed(item(null, null), 4), false, "no version to capture");
  assert.equal(coverOwed({ id: "x" }, 4), false, "a listing without versions owes nothing it cannot name");
});

test("the built-ins that owe a cover: designs first, narrowed by --only", () => {
  const cat = {
    builtIn: [
      { id: "template-a", kind: "template", version: "v1" },
      { id: "design-b", kind: "design", version: "v2" },
      { id: "template-c", kind: "template", version: "v1", thumb: { versionId: "v1", rev: 4, cover: "k" } },
      { id: "design-d", kind: "design", version: "v1" },
    ],
    yours: [{ id: "mine", kind: "template", version: "v1" }],
  };
  assert.deepEqual(owedCovers(cat, 4).map((i) => i.id), ["design-b", "design-d", "template-a"]);
  assert.deepEqual(owedCovers(cat, 4, { only: ["template-a", "template-c"] }).map((i) => i.id), ["template-a"]);
  assert.deepEqual(owedCovers({}, 4), []);
});

test("the upload is the request an editor's browser sends, and the entry is read at the bare version path", () => {
  const url = new URL(thumbRequest("https://example.com", { id: "template-invoice", version: "v7" }, 20701, 4));
  assert.equal(url.pathname, "/thumb");
  assert.deepEqual(Object.fromEntries(url.searchParams), { doc: "template-invoice", v: "v7", kind: "cover", sizes: "20701", r: "4" });
  assert.equal(contentBaseOf({ id: "template-invoice", version: "v7" }), "/content/template-invoice/v7/");
});

test("the loopback origin serves the capture page, refuses a path out of it, and fetches everything else from the deployment with the token", async () => {
  const dir = mkdtempSync(join(tmpdir(), "capture-origin-"));
  mkdirSync(join(dir, "assets"));
  writeFileSync(join(dir, "capture.html"), "<!doctype html><p>capture</p>");
  writeFileSync(join(dir, "assets", "a.js"), "window.x = 1;");
  writeFileSync(join(dir, "..", "secret.txt"), "not served");
  const seen = [];
  const fetchImpl = async (url, init) => {
    seen.push({ url, auth: init.headers.authorization ?? null });
    return new Response("body{}", { status: 200, headers: { "content-type": "text/css", "content-security-policy": "default-src 'none'", "x-frame-options": "DENY" } });
  };
  const o = await startCaptureOrigin({ origin: "https://example.com", token: "bshd_t", captureDir: dir, fetchImpl });
  try {
    const page = await fetch(`${o.url}${CAPTURE_PREFIX}capture.html`);
    assert.equal(page.status, 200);
    assert.match(page.headers.get("content-type"), /text\/html/);
    assert.match(await page.text(), /capture/);
    assert.equal((await fetch(`${o.url}${CAPTURE_PREFIX}assets/a.js`)).headers.get("content-type"), "text/javascript; charset=utf-8");
    assert.equal((await fetch(`${o.url}${CAPTURE_PREFIX}..%2Fsecret.txt`)).status, 404);
    assert.equal((await fetch(`${o.url}${CAPTURE_PREFIX}missing.js`)).status, 404);
    const css = await fetch(`${o.url}/content/doc/v1/style.css`);
    assert.equal(css.status, 200);
    assert.equal(await css.text(), "body{}");
    assert.equal(css.headers.get("content-security-policy"), null, "framing and policy headers stay at the deployment");
    assert.equal(css.headers.get("x-frame-options"), null);
    assert.deepEqual(seen, [{ url: "https://example.com/content/doc/v1/style.css", auth: "Bearer bshd_t" }]);
    assert.equal((await fetch(`${o.url}/content/doc/v1/x`, { method: "POST" })).status, 405);
  } finally {
    await o.close();
    rmSync(dir, { recursive: true, force: true });
    rmSync(join(dir, "..", "secret.txt"), { force: true });
  }
});

test("a browser is chosen as the e2e harness chooses one: configured, the Playwright cache, the system Chrome", () => {
  assert.deepEqual(browserChoices({ configured: "/opt/chrome", cached: "/cache/chromium", exists: () => true }).map((c) => c.via), ["BIKESHED_CHROME", "ms-playwright-cache", "channel:chrome"]);
  assert.deepEqual(browserChoices({ configured: undefined, cached: "/cache/chromium", exists: () => false }).map((c) => c.via), ["channel:chrome"]);
});

test("the capture page is never deployed: Hosting serves app/dist alone, the page builds elsewhere under the script's prefix, and git ignores it", () => {
  const hosting = JSON.parse(read("firebase.json")).hosting;
  assert.equal(hosting.public, "app/dist");
  const config = read("app/vite.capture.config.ts");
  assert.match(config, /CAPTURE_OUT_DIR = "dist-capture"/);
  assert.match(config, /base: CAPTURE_PREFIX/);
  assert.match(config, /publicDir: false/);
  assert.match(read(".gitignore"), /^app\/dist-capture\/$/m);
});
