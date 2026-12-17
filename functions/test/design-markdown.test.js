// SPDX-License-Identifier: Apache-2.0
// A Markdown document that wears a design: linked, themed through the vocabulary, and the same Markdown on the way back (SPEC §11, §25).

const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync, readdirSync } = require("node:fs");
const { join } = require("node:path");
const { parse } = require("yaml");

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
  assert.equal(EFFECT_PROPERTIES.length, 20);
  assert.deepEqual(EFFECT_PROPERTIES.filter((p) => !defined.has(p)), []);
});

test("figures are tabular only in a column the author right-aligned, and the page keeps a reading measure", () => {
  const table = /(?:^|\n)table \{([^}]*)\}/.exec(MARKDOWN_DESIGN_THEME_CSS)?.[1] ?? "";
  assert.match(table, /font-variant-numeric: lining-nums;/);
  assert.doesNotMatch(table, /tabular-nums/);
  assert.match(MARKDOWN_DESIGN_THEME_CSS, /:is\(td, th\)\[style\*="text-align:right"\] \{ font-variant-numeric: lining-nums tabular-nums; \}/);
  // The renderer marks a right-aligned column exactly as the rule expects.
  const html = renderMarkdown("# T\n\n| Item | Amount |\n|---|---:|\n| Rent | 1,200.00 |\n", { title: "T" }).html;
  assert.match(html, /<td style="text-align:right">1,200\.00<\/td>/);
  assert.match(MARKDOWN_DESIGN_THEME_CSS, /\nmain \{ max-width: min\(46rem, 68ch\);/);
});

test("a table head is a plain tint, never the desk a design may draw on", () => {
  const th = /(?:^|\n)th \{([^}]*)\}/.exec(MARKDOWN_DESIGN_THEME_CSS)?.[1] ?? "";
  assert.match(th, /background: var\(--color-surface-variant/);
  assert.doesNotMatch(MARKDOWN_DESIGN_THEME_CSS, /th[^{]*\{[^}]*--gradient-surface/);
});

test("a drop cap opens the paragraph under the title, also when a comment before the title renders as a preamble", () => {
  // Every built-in Markdown template opens with its licence line, which renders as a section of its own.
  const html = renderMarkdown("<!-- SPDX-License-Identifier: Apache-2.0 -->\n\n# Title\n\nThe opening paragraph.\n", { title: "Title" }).html;
  assert.match(html, /<main>\s*<section id="preamble">[\s\S]*?<\/section>\s*<section id="title">\s*<h1>Title<\/h1>\s*<p>The opening paragraph\./);
  const rule = /\/\* A design's drop cap[^\n]*\n([^{]+)\{ -webkit-initial-letter/.exec(MARKDOWN_DESIGN_THEME_CSS)?.[1] ?? "";
  const selectors = rule.split(",").map((s) => s.trim());
  assert.ok(selectors.includes("main > section:first-child > h1:first-child + p::first-letter"), "a document that opens on its title");
  assert.ok(selectors.includes("main > section#preamble:first-child + section > h1:first-child + p::first-letter"), "a document whose title follows a preamble");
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
  assert.ok(avoided.includes("tr") && !avoided.includes("table") && !avoided.includes("pre"), "rows stay whole; a long table or code block breaks with the page (a whole one left half a page empty, measured)");
  assert.match(print, /pre \{[^}]*orphans: 4; widows: 4;/, "a code block keeps four lines at either end of a break");
  assert.match(print, /thead \{ display: table-header-group; \}/, "its header repeats on each page");
  assert.ok(!avoided.includes("section"), "but never a section");
  // On paper an overflowing code block is cut off: a command lost its last flag.
  assert.match(print, /pre\s*\{[^}]*white-space:\s*pre-wrap/, "code wraps on paper");
});

test("a designed page is the templates' page on paper: its own margin on every page, the design's type, no motion", () => {
  // The margin is the body's padding, repeated on each page it breaks across
  // (measured in Chromium: 0.07in at the top of page two without it), so the
  // print dialog's margin setting does not matter and its URL and date lines
  // have no room.
  assert.match(MARKDOWN_DESIGN_THEME_CSS, /^@page \{ size: letter; margin: 0; \}$/m);
  const print = /@media print \{([\s\S]*?)\n\}/.exec(MARKDOWN_DESIGN_THEME_CSS)[1];
  assert.match(print, /body \{[^}]*padding: 0\.75in 0\.8in;[^}]*box-decoration-break: clone;/);
  // The design's print block sets the type in points: a fixed size here would
  // shrink Accessible's large type on paper.
  assert.doesNotMatch(print, /font-size:\s*\d/, "a fixed print size overrides the design's");
  assert.match(print, /main > section \{ animation: none; \}/);
  // Paper is white: the design's surface would otherwise print edge to edge (Broadside's cream, measured).
  assert.match(print, /html, body \{ background: none; \}/);
  // Motion only on screen, for those who have not asked for less.
  assert.match(MARKDOWN_DESIGN_THEME_CSS, /@media screen and \(prefers-reduced-motion: no-preference\) \{\s*main > section \{ animation: var\(--motion-enter, none\); \}/);
  // Every width rule says screen: Chrome lays a printed Letter page out about 740px wide.
  for (const m of MARKDOWN_DESIGN_THEME_CSS.matchAll(/@media ([^{]*width[^{]*)\{/g)) assert.match(m[1], /\bscreen\b/, m[1]);
});

test("the default theme, for a page that wears no design, is unchanged by any of it", () => {
  const { MARKDOWN_THEME_CSS } = require("../lib/lib/markdown/theme.js");
  for (const added of ["@page", "box-decoration-break", "--motion-enter", "--gradient-brand", "--ornament", "--surface-raised"]) {
    assert.ok(!MARKDOWN_THEME_CSS.includes(added), `${added} reached the default theme`);
  }
});

test("with a design or without, a section's heading keeps twice its room below above it, a wide table scrolls in its own box on a phone, and no paragraph ends on a lone word", () => {
  const { MARKDOWN_THEME_CSS } = require("../lib/lib/markdown/theme.js");
  for (const css of [MARKDOWN_THEME_CSS, MARKDOWN_DESIGN_THEME_CSS]) {
    // Every heading keeps 0.6em below it, so 1.2em above is twice that (D-88).
    assert.match(css, /\nh1, h2, h3, h4, h5, h6 \{\n  margin: 2\.2em 0 0\.6em;/);
    assert.match(css, /\nsection > :not\(section, h1, h2, h3, h4, h5, h6\) \+ section > :first-child:not\(h1\), section \+ section > :first-child:not\(h1\) \{ margin-top: max\(2rem, 1\.2em\); \}/);
    const narrow = [...css.matchAll(/@media screen and \(max-width: 600px\) \{([\s\S]*?)\n\}/g)].map((m) => m[1]).join("\n");
    assert.match(narrow, /\btable \{ display: block; max-width: 100%; overflow-x: auto; \}/);
    assert.match(css, /\np, li, dd, blockquote \{ text-wrap: pretty; \}/);
  }
});

/** Two sRGB colours mixed in OKLab, as `color-mix(in oklab, a share, b)` mixes them, and what WCAG makes of two colours. */
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
const times = (m, v) => m.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]);
const TO_LMS = [[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]];
const FROM_LMS = [[4.0767416621, -3.3077115913, 0.2309699292], [-1.2684380046, 2.6097574011, -0.3413193965], [-0.0041960863, -0.7034186147, 1.707614701]];
// OKLab is a straight change of axes from the cube roots, so a mix of those is the same mix.
const mixed = (a, b, share) => {
  const [x, y] = [a, b].map((c) => times(TO_LMS, c).map(Math.cbrt));
  return times(FROM_LMS, x.map((v, i) => (v * share + y[i] * (1 - share)) ** 3)).map((c) => Math.min(1, Math.max(0, c)));
};
const light = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const contrast = (a, b) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);

test("an alert's label reads on the paper of every built-in design, by day and by night", () => {
  const labels = [...MARKDOWN_DESIGN_THEME_CSS.matchAll(/> \.markdown-alert-title \{ color: color-mix\(in oklab, (#[0-9a-f]{6}) (\d+)%, var\(--color-on-surface, (#[0-9a-f]{6})\)\); \}/g)];
  assert.equal(labels.length, 5);
  for (const [, own, , fallback] of labels) assert.equal(fallback, own, "without the design's file the label keeps its own colour");
  const root = join(__dirname, "..", "..", "content", "designs");
  const sources = readdirSync(root, { recursive: true }).filter((p) => /(^|[\\/])DESIGN\.md$/.test(p));
  assert.ok(sources.length > 60, `${sources.length} built-in designs`);
  for (const source of sources) {
    const { colors } = parse(/^---\n([\s\S]*?)\n---/.exec(readFileSync(join(root, source), "utf8"))[1]);
    for (const [scheme, c] of [["light", colors], ["dark", { ...colors, ...colors.dark }]]) {
      for (const [, own, share] of labels) {
        const found = contrast(mixed(rgb(own), rgb(c["on-surface"]), Number(share) / 100), rgb(c.surface));
        assert.ok(found >= 4.5, `${source}, ${scheme}: ${own} reads at ${found.toFixed(2)}:1`);
      }
    }
  }
});
