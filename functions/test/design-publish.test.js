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
  assert.deepEqual(made, {
    source: "DESIGN.md",
    lib: "@google/design.md@0.4.1-db977b3c",
    compiler: 2,
    name: "Acme",
    errors: 0,
    // What a picker draws without loading the design (§25).
    swatch: { colors: ["#1a4d8f", "#e4572e", "#e4572e", "#ffffff", "#17202b"], font: "Acme Sans" },
    facets: { ground: "light", hue: "blue", type: "sans", energy: "lively" },
  });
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

test("compileUpload takes the page it is given", async () => {
  const site = "<title>Site</title><p>Home</p>";
  const about = "<title>About</title><p>Us</p>";
  // What an upload resolves to on its own: the nested index, of the two pages.
  const extracted = { files: [file("site/index.htm", site), file("about.html", about)], entry: "site/index.htm", format: "html", archive: true };
  const given = await compileUpload(extracted, "fallback", { entry: "about.html" });
  assert.deepEqual([given.entry, given.format, given.title], ["about.html", "html", "About"], "the page it is given, not the one it would choose");
  const own = await compileUpload({ ...extracted, entry: "about.html" }, "fallback", { entry: "site/index.htm" });
  assert.deepEqual([own.entry, own.format, own.title], ["site/index.htm", "html", "Site"], "whatever the bundle says, and an .htm is a page");
  assert.deepEqual(rels(own), ["about.html", "site/index.htm"]);

  // A Markdown page beside a DESIGN.md that is prose, and one beside a design: the page is still the page.
  const notes = { files: [file("DESIGN.md", "# Our design notes\n"), file("guide/index.md", "# Guide\n")], entry: "DESIGN.md", format: "design", archive: true };
  const md = await compileUpload(notes, "fallback", { entry: "guide/index.md" });
  assert.deepEqual([md.entry, md.sourceEntry, md.format, md.title], ["guide/index.html", "guide/index.md", "markdown", "Guide"]);
  const designed = await compileUpload({ ...notes, files: [file("DESIGN.md", acme), file("guide/index.md", "# Guide\n")] }, "fallback", { entry: "guide/index.md" });
  assert.deepEqual([designed.design, designed.sourceEntry], [undefined, "guide/index.md"]);

  // A page that is not one of its files, or not a page, is refused; a design's page is its DESIGN.md.
  assert.match((await compileUpload(extracted, "fallback", { entry: "contact.html" })).error, /contact\.html/);
  assert.match((await compileUpload({ ...extracted, files: [...extracted.files, file("logo.svg", "<svg/>")] }, "fallback", { entry: "logo.svg" })).error, /logo\.svg/);
  const design = await compileUpload({ files: [file("DESIGN.md", acme)], entry: "DESIGN.md", format: "design", archive: true }, "fallback", { asDesign: true, entry: "DESIGN.md" });
  assert.deepEqual([design.entry, design.sourceEntry, design.design.name], ["index.html", "DESIGN.md", "Acme"]);
  assert.match((await compileUpload(notes, "fallback", { asDesign: true, entry: "guide/index.md" })).error, /DESIGN\.md/);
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

test("a design's logo is stored once, though its source and its compiled copy both name it", async () => {
  const logo = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8"/></svg>';
  const extracted = { files: [file("DESIGN.md", acme), file("logo/acme.svg", logo)], entry: "DESIGN.md", format: "design", archive: true };
  const c = await compileUpload(extracted, "fallback");
  assert.deepEqual(rels(c).filter((r) => r.includes("acme.svg")), ["_design/graphics/logo/acme.svg", "logo/acme.svg"]);
  assert.match(c.files.find((f) => f.rel === "_design/design.css").data.toString(), /--logo: url\("graphics\/logo\/acme\.svg"\);/);
  // The compiled copy is the source's bytes, untouched, so the two names share one blob.
  assert.equal(new Set(c.files.filter((f) => f.rel.endsWith("acme.svg")).map((f) => sha(f.data))).size, 1);
  const saved = [];
  const bucket = { file: (name) => ({ save: async () => void saved.push(name) }) };
  await storeFiles("acme", c.files, bucket);
  assert.equal(saved.filter((k) => k.endsWith(sha(Buffer.from(logo)))).length, 1, "its bytes are written once");
  assert.equal(saved.length, new Set(c.files.map((f) => sha(f.data))).size, "and nothing is written twice");
});

test("a revision reads the graphics it checks, as it reads the text it compiles, and still not a font", async () => {
  const logo = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>');
  const grid = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><circle r="1"/></svg>');
  const effects = Buffer.from(':root { --pattern: url("graphics/grid.svg"); }');
  const font = Buffer.from("wOF2 font bytes");
  const sheet = Buffer.from('@font-face { font-family: "Acme Sans"; src: url("A.woff2") format("woff2"); }');
  const blobs = new Map([acme, logo, grid, effects, sheet].map((b) => [sha(Buffer.from(b)), Buffer.from(b)]));
  const read = [];
  const bucket = { file: (name) => ({ async download() { read.push(name); return [blobs.get(name.split("/").pop())]; } }) };
  const listed = (rel, b) => ({ rel, size: Buffer.from(b).length, sha256: sha(Buffer.from(b)) });
  const base = [listed("DESIGN.md", acme), listed("logo/acme.svg", logo), listed("graphics/grid.svg", grid), listed("graphics/unused.svg", grid), listed("effects.css", effects), listed("fonts/fonts.css", sheet), listed("fonts/A.woff2", font)];
  const c = await compileDesignBundle({ files: base, fallbackTitle: "x", docId: "acme", bucket });
  assert.equal(c.design.errors, 0, JSON.stringify(c.compiled.findings));
  const names = new Set(read.map((k) => k.split("/").pop()));
  assert.ok(names.has(sha(logo)) && names.has(sha(grid)) && names.has(sha(effects)), "the logo, the pattern and effects.css are read");
  assert.ok(!names.has(sha(font)), "the font is not");
  assert.equal(read.length, 5, `read ${read.length}: the sources, effects.css and the two graphics, each once`);
  assert.ok(c.files.some((f) => f.rel === "_design/graphics/graphics/grid.svg" && f.data.equals(grid)));
  assert.ok(!c.files.some((f) => f.rel === "_design/graphics/graphics/unused.svg"), "a graphic nothing names is neither read nor copied");
  // Negative control: a carried graphic the revision did not read cannot be checked, so it is refused.
  const inHand = base.map((f) => (f.rel === "DESIGN.md" ? file("DESIGN.md", acme) : f.rel === "effects.css" ? { rel: f.rel, data: effects } : f));
  const blind = await compileDesignBundle({ files: inHand, fallbackTitle: "x" });
  assert.ok(blind.compiled.findings.some((f) => f.rule === "bikeshed/graphics" && /could not be read/.test(f.message)), JSON.stringify(blind.compiled.findings));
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
