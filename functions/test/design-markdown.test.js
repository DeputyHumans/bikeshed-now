// SPDX-License-Identifier: Apache-2.0
// A Markdown document that wears a design: linked, themed through the vocabulary, and the same Markdown on the way back (SPEC §11, §25).

const test = require("node:test");
const assert = require("node:assert/strict");

const { renderMarkdown } = require("../lib/lib/markdown/render.js");
const { htmlToMarkdown } = require("../lib/lib/markdown/serialize.js");
const { MARKDOWN_DESIGN_THEME_CSS, designHref } = require("../lib/lib/markdown/theme.js");
const { compileBundle } = require("../lib/lib/publish.js");
const { markdownDesign } = require("../lib/lib/draft.js");
const { vocabularyDeclarations, deriveVocabulary } = require("../lib/lib/design/vocabulary.js");

const SOURCE = "# Weekly update\n\n## Done\n\n- Shipped the invoice template.\n\n| Item | Amount |\n|---|---|\n| Design | 1,200.00 |\n";

test("a designed page links its design and restates the theme through it", () => {
  const plain = renderMarkdown(SOURCE, { title: "Weekly update" }).html;
  const designed = renderMarkdown(SOURCE, { title: "Weekly update", designHref: "_design/design.css" }).html;
  assert.doesNotMatch(plain, /_design\/design\.css/);
  assert.match(designed, /<link rel="stylesheet" href="_design\/design\.css">\n<style id="bshd-md-theme">/);
  assert.match(designed, /var\(--color-on-surface, #1a1a26\)/);
  // The body is the same either way: a design changes how it looks, not what it says.
  const body = (html) => html.slice(html.indexOf("<body>"));
  assert.equal(body(designed), body(plain));
});

test("a designed page comes back as the same Markdown", () => {
  const designed = renderMarkdown(SOURCE, { title: "Weekly update", designHref: "_design/design.css" }).html;
  assert.equal(htmlToMarkdown(designed), htmlToMarkdown(renderMarkdown(SOURCE, { title: "Weekly update" }).html));
  assert.doesNotMatch(htmlToMarkdown(designed), /design\.css|--color/);
});

test("a nested page links its design from the document's root", () => {
  assert.equal(designHref("index.html"), "_design/design.css");
  assert.equal(designHref("notes/q4/index.html"), "../../_design/design.css");
});

test("a bundle that carries a design's stylesheet is rendered in it; one that does not is not", () => {
  const file = (rel, text) => ({ rel, data: Buffer.from(text) });
  const designed = compileBundle({ files: [file("index.md", SOURCE), file("_design/design.css", ":root{}")], entry: "index.md", format: "markdown" }, "x");
  assert.match(designed.files.find((f) => f.rel === "index.html").data.toString(), /href="_design\/design\.css"/);
  const plain = compileBundle({ files: [file("index.md", SOURCE)], entry: "index.md", format: "markdown" }, "x");
  assert.doesNotMatch(plain.files.find((f) => f.rel === "index.html").data.toString(), /_design/);
});

test("a stored version with a design renders again with it; any other version without", () => {
  const sha = "a".repeat(64);
  const stored = (files) => ({ entry: "index.html", format: "markdown", versionId: "v2", record: { layout: "blobs", files, hashes: files.map(() => sha), sizes: files.map(() => 1) } });
  assert.deepEqual(markdownDesign("doc", stored(["index.md", "index.html", "_design/design.css"])), { designHref: "_design/design.css" });
  assert.deepEqual(markdownDesign("doc", stored(["index.md", "index.html"])), {});
  // A version from before files were stored once can wear no design: its prefix answers any name.
  assert.deepEqual(markdownDesign("doc", { entry: "index.html", format: "markdown", versionId: "v1", record: { storagePrefix: "docs/doc/v1" } }), {});
});

test("every custom property the theme reads is one the vocabulary defines", () => {
  // An unresolved var() falls back here, so a typo would not break a page: it
  // would quietly ignore the design, which is worse, because nothing shows it.
  const ds = { colors: new Map(), typography: new Map(), rounded: new Map(), spacing: new Map(), components: new Map(), symbolTable: new Map() };
  const defined = new Set(vocabularyDeclarations(deriveVocabulary(ds)).map(([name]) => name));
  const used = [...MARKDOWN_DESIGN_THEME_CSS.matchAll(/var\((--[a-z0-9-]+)/g)].map((m) => m[1]);
  assert.ok(used.length > 15, `${used.length} properties read`);
  assert.deepEqual([...new Set(used.filter((n) => !defined.has(n)))], []);
  // Every effect is defined in every design, effects layer or not, so a template may read any of them.
  const { EFFECT_PROPERTIES } = require("../lib/lib/design/vocabulary.js");
  assert.equal(EFFECT_PROPERTIES.length, 19);
  assert.deepEqual(EFFECT_PROPERTIES.filter((p) => !defined.has(p)), []);
});

test("every custom property the design's own page reads is one the vocabulary defines", async () => {
  // The page is styled through the vocabulary alone, the effects included, so it renders in the design it shows.
  const { readFileSync } = require("node:fs");
  const { join } = require("node:path");
  const { compileDesign } = require("../lib/lib/design/compile.js");
  const { renderDesignPreview } = require("../lib/lib/design/preview.js");
  const source = readFileSync(join(__dirname, "fixtures", "design", "acme", "DESIGN.md"), "utf8");
  const files = new Map([["DESIGN.md", Buffer.from(source)], ["logo.svg", Buffer.from("<svg/>")]]);
  const compiled = await compileDesign({ source, files });
  const html = renderDesignPreview({ compiled, source, files: [...files.keys()] });
  const defined = new Set(vocabularyDeclarations(compiled.vocabulary).map(([name]) => name));
  const used = [...html.matchAll(/var\((--[a-z0-9-]+)/g)].map((m) => m[1]);
  for (const p of ["--gradient-brand", "--pattern", "--logo", "--surface-raised", "--shadow-2", "--backdrop", "--glow", "--motion-enter", "--motion-ambient", "--display-case", "--rule-weight"]) {
    assert.ok(used.includes(p), `the page reads ${p}`);
  }
  assert.deepEqual([...new Set(used.filter((n) => !defined.has(n)))], []);
});

test("a designed page prints from its first page", () => {
  // The renderer wraps a heading and everything under it in a <section>, so a
  // document under one title is one section: kept from breaking inside, it is
  // pushed whole past page one, which prints blank (measured in Chromium).
  const print = /@media print \{([\s\S]*?)\n\}/.exec(MARKDOWN_DESIGN_THEME_CSS)[1];
  const avoided = [...print.matchAll(/([^{}]+)\{[^}]*break-inside:\s*avoid/g)].flatMap((m) => m[1].split(",").map((s) => s.trim()));
  assert.ok(avoided.includes("table") && avoided.includes("pre"), "tables and code still stay whole");
  assert.ok(!avoided.includes("section"), "but never a section");
  // On paper an overflowing code block is cut off: a command lost its last flag.
  assert.match(print, /pre\s*\{[^}]*white-space:\s*pre-wrap/, "code wraps on paper");
});
