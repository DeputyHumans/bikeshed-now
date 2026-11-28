// SPDX-License-Identifier: Apache-2.0
// A design system's version: chosen by its DESIGN.md, compiled whole, stored once (SPEC §4, §25).

const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const { compileUpload, compileDesignBundle, isDesignVersion } = require("../lib/lib/design/bundle.js");
const { extractBundle } = require("../lib/lib/bundle.js");
const { storeFiles } = require("../lib/lib/blobs.js");
const { versionNote } = require("../lib/lib/publish.js");

const acme = readFileSync(join(__dirname, "fixtures", "design", "acme", "DESIGN.md"), "utf8");
const sha = (b) => createHash("sha256").update(b).digest("hex");
const file = (rel, text) => ({ rel, data: Buffer.from(text, "utf8") });
const rels = (c) => c.files.map((f) => f.rel).sort();

test("a DESIGN.md uploaded alone is a design system, and its page is written for it", async () => {
  const extracted = extractBundle(Buffer.from(acme), "DESIGN.md", 1e7);
  assert.equal(extracted.format, "design");
  const c = await compileUpload(extracted, "fallback");
  assert.equal(c.entry, "index.html");
  assert.equal(c.sourceEntry, "DESIGN.md");
  assert.equal(c.format, "html");
  assert.equal(c.title, "Acme");
  const { warnings, ...made } = c.design;
  assert.deepEqual(made, { source: "DESIGN.md", lib: "@google/design.md@0.4.1-db977b3c", compiler: 1, name: "Acme", errors: 0 });
  assert.equal(typeof warnings, "number");
  assert.equal(isDesignVersion({ design: c.design }), true);
  assert.deepEqual(rels(c), ["DESIGN.md", "_design/design.css", "exports/tailwind.config.json", "exports/tailwind.css", "exports/tokens.json", "index.html"]);
  assert.match(c.files.find((f) => f.rel === "index.html").data.toString(), /<h1>Acme<\/h1>/);
});

test("a DESIGN.md without front matter is prose, and the bundle is read as if it were not there", async () => {
  const extracted = { files: [file("DESIGN.md", "# Our design notes\n\nWe like blue.\n"), file("index.html", "<title>Site</title>")], entry: "DESIGN.md", format: "design", archive: true };
  const c = await compileUpload(extracted, "fallback");
  assert.equal(c.design, undefined);
  assert.equal(c.entry, "index.html");
  assert.equal(c.format, "html");
});

test("front matter that defines no tokens is refused with the reason", async () => {
  const extracted = extractBundle(Buffer.from("---\nname: [broken\n---\n\n## Overview\n"), "DESIGN.md", 1e7);
  const c = await compileUpload(extracted, "fallback");
  assert.match(c.error, /defines no tokens/);
});

test("asking for a design with a page that is not one is refused, not quietly published as a page", async () => {
  const extracted = extractBundle(Buffer.from("# Notes"), "index.md", 1e7);
  const c = await compileUpload(extracted, "fallback", { asDesign: true });
  assert.match(c.error, /DESIGN\.md with tokens/);
});

test("Bikeshed writes the page, the stylesheet and the downloads; an author's copies of them are left out", async () => {
  const extracted = {
    files: [file("DESIGN.md", acme), file("index.html", "<h1>mine</h1>"), file("_design/design.css", "body{color:red}"), file("exports/tokens.json", "{}"), file("VOICE.md", "Plain.\n")],
    entry: "DESIGN.md",
    format: "design",
    archive: true,
  };
  const c = await compileUpload(extracted, "fallback");
  assert.doesNotMatch(c.files.find((f) => f.rel === "index.html").data.toString(), /<h1>mine<\/h1>/);
  assert.doesNotMatch(c.files.find((f) => f.rel === "_design/design.css").data.toString(), /color:red/);
  assert.equal(c.files.filter((f) => f.rel === "index.html").length, 1);
  assert.ok(c.files.some((f) => f.rel === "VOICE.md"));
});

test("a revision reads only the sources it compiles, and carries a stored font without its bytes", async () => {
  const font = Buffer.from("wOF2 font bytes");
  const sheet = '@font-face { font-family: "Acme Sans"; src: url("A.woff2") format("woff2"); }';
  const stored = new Map([[sha(Buffer.from(acme)), Buffer.from(acme)], [sha(Buffer.from(sheet)), Buffer.from(sheet)]]);
  const read = [];
  const bucket = {
    file(name) {
      return {
        async download() {
          read.push(name);
          const hash = name.split("/").pop();
          if (!stored.has(hash)) throw new Error(`not stored: ${name}`);
          return [stored.get(hash)];
        },
      };
    },
  };
  const base = [
    { rel: "DESIGN.md", size: acme.length, sha256: sha(Buffer.from(acme)) },
    { rel: "fonts/fonts.css", size: sheet.length, sha256: sha(Buffer.from(sheet)) },
    { rel: "fonts/A.woff2", size: font.length, sha256: sha(font) },
    { rel: "index.html", size: 1, sha256: "0".repeat(64) },
  ];
  const c = await compileDesignBundle({ files: base, fallbackTitle: "x", docId: "acme", bucket });
  assert.deepEqual(read.sort(), [`docs/acme/blobs/${sha(Buffer.from(acme))}`, `docs/acme/blobs/${sha(Buffer.from(sheet))}`].sort());
  const copied = c.files.find((f) => f.rel === "_design/fonts/A.woff2");
  assert.deepEqual(copied, { rel: "_design/fonts/A.woff2", size: font.length, sha256: sha(font) }, "the font is named, not read");
  assert.match(c.files.find((f) => f.rel === "_design/design.css").data.toString(), /url\("fonts\/A\.woff2"\)/);
});

test("a version stores only what the document does not already hold", async () => {
  // A design's revision writes its stylesheet and page again; when they are
  // unchanged, the head already names their bytes and nothing is sent.
  const saved = [];
  const bucket = { file: (name) => ({ save: async () => void saved.push(name) }) };
  const css = Buffer.from(":root{}");
  const page = Buffer.from("<h1>Acme</h1>");
  const changed = Buffer.from("---\nname: Acme v2\n---\n");
  const written = await storeFiles("acme", [{ rel: "_design/design.css", data: css }, { rel: "index.html", data: page }, { rel: "DESIGN.md", data: changed }], bucket, new Set([sha(css), sha(page)]));
  assert.equal(written, 1);
  assert.deepEqual(saved, [`docs/acme/blobs/${sha(changed)}`]);
  // Negative control: without the head's hashes, all three are sent.
  saved.length = 0;
  assert.equal(await storeFiles("acme", [{ rel: "_design/design.css", data: css }, { rel: "index.html", data: page }, { rel: "DESIGN.md", data: changed }], bucket), 3);
});

test("a version's note is one line of at most 200 characters", () => {
  assert.equal(versionNote(undefined), undefined);
  assert.equal(versionNote("  "), undefined);
  assert.equal(versionNote("Restyled with\n  Acme v4 "), "Restyled with Acme v4");
  assert.match(versionNote("x".repeat(201)).error, /at most 200/);
  assert.match(versionNote(7).error, /line of text/);
});
