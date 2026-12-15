// SPDX-License-Identifier: Apache-2.0
// A design's own poster is the first thing its page shows, is checked like its other texts, and never reaches a document (SPEC §25, ADR 0060).

const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const { compileDesignBundle, compileUpload } = require("../lib/lib/design/bundle.js");
const { compileDesign } = require("../lib/lib/design/compile.js");
const { POSTER_MAX_BYTES, readPoster } = require("../lib/lib/design/poster.js");
const { TABS } = require("../lib/lib/design/preview.js");

const acme = readFileSync(join(__dirname, "fixtures", "design", "acme", "DESIGN.md"), "utf8");
const sha = (b) => createHash("sha256").update(b).digest("hex");
const POSTER = '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Acme</title><link rel="stylesheet" href="_design/design.css"><link rel="stylesheet" href="components/menu.css"></head><body><h1>Acme</h1><script src="components/menu.js"></script></body></html>';
const ASSETS = { "components/menu.css": ".menu{}", "components/menu.js": "// menu" };
const bundle = (extra = {}) =>
  Object.entries({ "DESIGN.md": acme, "components/button.html": "<button>Pay</button>", ...extra }).map(([rel, data]) => ({ rel, data: Buffer.from(data) }));
const made = async (extra) => {
  const c = await compileDesignBundle({ files: bundle(extra), fallbackTitle: "x" });
  assert.ok(!("error" in c), c.error);
  return { c, html: c.files.find((f) => f.rel === "index.html").data.toString(), found: c.compiled.findings.filter((f) => f.rule === "bikeshed/poster") };
};
const tabsIn = (html) => [...html.matchAll(/id="show-([a-z]+)"( checked)?/g)].map((m) => [m[1], !!m[2]]);

test("a design with a poster opens on it: a tab of its own, first and chosen, with the others after it", async () => {
  const { html, found } = await made({ "poster.html": POSTER, ...ASSETS });
  assert.deepEqual(found, []);
  assert.deepEqual(tabsIn(html), [["poster", true], ...TABS.map(([id]) => [id, false])]);
  const order = ['<div class="tabs"', '<div class="panel" id="poster"', '<div class="panel" id="overview"'].map((s) => html.indexOf(s));
  assert.ok(order[0] > 0 && order[0] < order[1] && order[1] < order[2], `${order}`);
  assert.match(html, /main:has\(#show-poster:checked\) #poster, main:has\(#show-overview:checked\) #overview/);
  assert.match(html, /@supports not selector\(:has\(\*\)\) \{ #poster \{ display: block; \} \}/);
  // Header 60, tabs 48, and the rest of the first screen is the poster: the cover.
  assert.match(html, /#poster iframe \{[^}]*height: calc\(100vh - 108px\)/);
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), [], "no id twice");
});

test("the poster's frame is governed as the page is: no sandbox of its own, loaded with the page, by a relative address", async () => {
  const { html } = await made({ "poster.html": POSTER, ...ASSETS });
  const frame = /<div class="panel" id="poster"[^>]*>(<iframe[^>]*>)<\/iframe><\/div>/.exec(html)[1];
  // A sandbox here would keep a trusted design's scripts off; allow-scripts here would grant nothing a parent withholds.
  assert.doesNotMatch(frame, /sandbox/);
  // A lazy frame is not waited for by the page's load, so a cover could be taken without it.
  assert.doesNotMatch(frame, /loading/);
  assert.match(frame, /\ssrc="poster\.html"/, "relative, so the variant a trusted reader is given is inherited");
  assert.match(frame, /\stitle="Acme, shown by its author"/);
  assert.doesNotMatch(html, /<script/i, "the page itself still runs nothing");
  // Negative control: a component sheet is a still sample, so its frame does carry one.
  assert.match(html, /<iframe sandbox="allow-same-origin" loading="lazy" src="components\/button\.html"/);
});

test("a design without a poster is the page it always was", async () => {
  const { html, c } = await made({});
  assert.equal(c.compiled.poster, false);
  assert.deepEqual(tabsIn(html), TABS.map(([id], i) => [id, i === 0]));
  assert.doesNotMatch(html, /#poster\b|id="poster"|poster\.html/);
});

test("what is wrong with a poster is a warning, and never stands between the design and a document", async () => {
  const bare = await made({ "poster.html": "<!doctype html><title>x</title><h1>Acme</h1>" });
  assert.deepEqual(bare.found.map((f) => [f.severity, f.path]), [["warning", "poster.html"]]);
  assert.match(bare.found[0].message, /does not link _design\/design\.css/);
  assert.equal(bare.c.compiled.blocking, false);
  assert.equal(bare.c.compiled.poster, true, "still shown");

  const lost = await made({ "poster.html": POSTER, "components/menu.css": ".menu{}" });
  assert.equal(lost.found.length, 1);
  assert.match(lost.found[0].message, /loads components\/menu\.js, which this design does not have\. Publish it/);

  const big = await made({ "poster.html": POSTER + " ".repeat(POSTER_MAX_BYTES), ...ASSETS });
  assert.match(big.found[0].message, /over 256 KB/);
  assert.equal(big.c.compiled.poster, false);
  assert.deepEqual(tabsIn(big.html)[0], ["overview", true], "too large to show, so the page opens as it would without one");

  const latin = await compileDesignBundle({ files: [...bundle(ASSETS), { rel: "poster.html", data: Buffer.concat([Buffer.from(POSTER), Buffer.from([0xe9, 0x20])]) }], fallbackTitle: "x" });
  assert.match(latin.compiled.findings.find((f) => f.rule === "bikeshed/poster").message, /not UTF-8/);
  assert.equal(latin.compiled.poster, false);
});

test("a poster's own files are looked for as a browser would, and nothing it only mentions is", () => {
  const has = (path) => ["_design/design.css", "img/a b.png", "x.css"].includes(path);
  const missing = (body) => readPoster(Buffer.from(`<link rel="stylesheet" href="_design/design.css">${body}`), has).problems;
  for (const fine of [
    '<img src="img/a%20b.png">', '<link rel="stylesheet" href="./x.css?v=2">', '<img src="data:image/gif;base64,R0">', '<svg><use href="#m"/></svg><i style="fill:url(#g)"></i>',
    '<a href="other.html">a link is not a load</a>', '<!-- <img src="gone.png"> -->', '<script>img.src = next.dataset.src;</script>', '<SCRIPT>a.src="gone.png"</SCRIPT>',
  ]) assert.deepEqual(missing(fine), [], fine);
  for (const [body, path] of [['<img src="gone.png">', "gone.png"], ['<img src="../up.png">', "../up.png"], ['<img src="/root.png">', "/root.png"], ['<i style="background:url(gone.svg)"></i>', "gone.svg"], ['<!-- x --><script src="gone.js"></script>', "gone.js"]]) {
    assert.equal(missing(body).length, 1, body);
    assert.ok(missing(body)[0].includes(`loads ${path},`), missing(body)[0]);
  }
  const many = missing(Array.from({ length: 8 }, (_, i) => `<img src="g${i}.png">`).join(""));
  assert.match(many[0], /g0\.png, g1\.png, g2\.png, g3\.png, g4\.png and 3 more/);
  // An unclosed comment or script is read once, not once per opening.
  const started = Date.now();
  missing("<script>".repeat(30_000) + "<!--".repeat(30_000));
  assert.ok(Date.now() - started < 2000, `${Date.now() - started} ms`);
});

test("a poster that loads from another site is an error, as any of a design's texts is; a link to one is not", async () => {
  const compile = (html) => compileDesign({ source: acme, files: new Map([["DESIGN.md", Buffer.from(acme)], ["poster.html", Buffer.from(html)]]) });
  const bad = await compile(POSTER.replace("components/menu.js", "https://cdn.example.com/menu.js"));
  assert.deepEqual(bad.findings.filter((f) => f.rule === "bikeshed/external-url").map((f) => [f.severity, f.path]), [["error", "poster.html"]]);
  assert.equal(bad.blocking, true);
  const linked = await compile(POSTER.replace("<h1>", '<a href="https://example.com/">Visit</a><h1>'));
  assert.deepEqual(linked.findings.filter((f) => f.rule === "bikeshed/external-url"), []);
});

test("a revision that leaves the poster out still reads it, and opens on it", async () => {
  const texts = { "DESIGN.md": acme, "poster.html": POSTER };
  const stored = new Map(Object.values(texts).map((t) => [sha(Buffer.from(t)), Buffer.from(t)]));
  const read = [];
  const bucket = { file: (name) => ({ async download() { read.push(name.split("/").pop()); return [stored.get(name.split("/").pop())]; } }) };
  const files = [...Object.entries(texts), ...Object.entries(ASSETS)].map(([rel, t]) => ({ rel, size: Buffer.byteLength(t), sha256: sha(Buffer.from(t)) }));
  const c = await compileDesignBundle({ files, fallbackTitle: "x", docId: "acme", bucket });
  assert.equal(c.compiled.poster, true);
  assert.deepEqual(read.sort(), Object.values(texts).map((t) => sha(Buffer.from(t))).sort(), "the poster is read, and what it uses is only listed");
  assert.deepEqual(c.compiled.findings.filter((f) => f.rule === "bikeshed/poster"), [], "a listed file is one the design has");
});

test("a folder with a DESIGN.md and a poster.html is a design, and what a document takes of it holds no poster", async () => {
  const extracted = { files: bundle({ "poster.html": POSTER, ...ASSETS }), entry: "DESIGN.md", format: "design", archive: true };
  const c = await compileUpload(extracted, "fallback");
  assert.equal(c.sourceEntry, "DESIGN.md");
  assert.equal(c.entry, "index.html");
  const taken = c.files.map((f) => f.rel).filter((r) => r.startsWith("_design/"));
  assert.ok(taken.includes("_design/design.css"));
  assert.deepEqual(taken.filter((r) => /poster|menu/.test(r)), []);
  assert.doesNotMatch(c.files.find((f) => f.rel === "_design/design.css").data.toString(), /poster|menu/);
});
