// SPDX-License-Identifier: Apache-2.0
// Where a synced item's files go in a repository, and which of its files are never sent (SPEC §27).

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { layoutOf } = require("../lib/lib/github/layout.js");

const f = (rel, size = 10) => ({ rel, size, sha256: "ab".repeat(32) });
const base = { kind: "document", format: "markdown", fileName: "plan.md", dir: "docs", entry: "index.html", sourceEntry: "index.md" };
const DESIGN_WRITTEN = ["index.html", "_design/tokens.css", "exports/tailwind.css"];

const table = [
  {
    name: "a single Markdown page",
    input: { ...base, files: [f("index.md"), f("index.html")] },
    directory: false,
    paths: [["docs/plan.md", "index.md"]],
    left: [["index.html", "rendered"]],
  },
  {
    name: "a Markdown page with an image is a directory",
    input: { ...base, files: [f("index.md"), f("index.html"), f("img/a.png")] },
    directory: true,
    paths: [["docs/plan/index.md", "index.md"], ["docs/plan/img/a.png", "img/a.png"]],
    left: [["index.html", "rendered"]],
  },
  {
    name: "a Markdown page with AGENTS.md is a directory",
    input: { ...base, files: [f("index.md"), f("index.html"), f("AGENTS.md")] },
    directory: true,
    paths: [["docs/plan/index.md", "index.md"], ["docs/plan/AGENTS.md", "AGENTS.md"]],
    left: [["index.html", "rendered"]],
  },
  {
    name: "an HTML page with CSS and JS is a directory",
    input: { ...base, format: "html", fileName: "deck.html", entry: "index.html", sourceEntry: undefined, files: [f("index.html"), f("app.css"), f("app.js")] },
    directory: true,
    paths: [["docs/deck/index.html", "index.html"], ["docs/deck/app.css", "app.css"], ["docs/deck/app.js", "app.js"]],
    left: [],
  },
  {
    name: "an HTML page alone",
    input: { ...base, format: "html", fileName: "deck.html", entry: "index.html", sourceEntry: undefined, files: [f("index.html")] },
    directory: false,
    paths: [["docs/deck.html", "index.html"]],
    left: [],
  },
  {
    name: "a template is a directory, with _design dropped",
    input: { ...base, kind: "template", format: "html", fileName: "pitch", entry: "index.html", sourceEntry: undefined, files: [f("index.html"), f("_design/tokens.css"), f("_design/DESIGN.md")] },
    directory: true,
    paths: [["docs/pitch/index.html", "index.html"]],
    left: [["_design/tokens.css", "generated"], ["_design/DESIGN.md", "generated"]],
  },
  {
    name: "a design keeps its authored files and drops what is written",
    input: {
      ...base, kind: "design", format: "html", fileName: "brand", entry: "index.html", sourceEntry: "DESIGN.md",
      files: [f("DESIGN.md"), f("VOICE.md"), f("fonts/a.woff2"), ...DESIGN_WRITTEN.map((r) => f(r))],
    },
    directory: true,
    paths: [["docs/brand/DESIGN.md", "DESIGN.md"], ["docs/brand/VOICE.md", "VOICE.md"], ["docs/brand/fonts/a.woff2", "fonts/a.woff2"]],
    left: DESIGN_WRITTEN.map((r) => [r, "generated"]),
  },
  {
    name: "a Markdown document's rendered entry is dropped even beside other files",
    input: { ...base, entry: "page.html", files: [f("index.md"), f("page.html"), f("a.png")] },
    directory: true,
    paths: [["docs/plan/index.md", "index.md"], ["docs/plan/a.png", "a.png"]],
    left: [["page.html", "rendered"]],
  },
  {
    name: "the repository root maps to no leading slash",
    input: { ...base, dir: "", files: [f("index.md"), f("index.html")] },
    directory: false,
    paths: [["plan.md", "index.md"]],
    left: [["index.html", "rendered"]],
  },
  {
    name: "a root directory document has no leading slash either",
    input: { ...base, dir: "", files: [f("index.md"), f("index.html"), f("a.png")] },
    directory: true,
    paths: [["plan/index.md", "index.md"], ["plan/a.png", "a.png"]],
    left: [["index.html", "rendered"]],
  },
  {
    name: "a document named README.md",
    input: { ...base, fileName: "README.md", files: [f("index.md"), f("index.html")] },
    directory: false,
    paths: [["docs/README.md", "index.md"]],
    left: [["index.html", "rendered"]],
  },
  {
    name: "a README.md directory document is README/",
    input: { ...base, fileName: "README.md", files: [f("index.md"), f("index.html"), f("a.png")] },
    directory: true,
    paths: [["docs/README/index.md", "index.md"], ["docs/README/a.png", "a.png"]],
    left: [["index.html", "rendered"]],
  },
  {
    name: "left-out paths are never laid out",
    input: { ...base, files: [f("index.md"), f("index.html"), f(".env"), f("node_modules/x.js"), f("a/.DS_Store")] },
    directory: false,
    paths: [["docs/plan.md", "index.md"]],
    left: [["index.html", "rendered"], [".env", "left-out"], ["node_modules/x.js", "left-out"], ["a/.DS_Store", "left-out"]],
  },
  {
    name: "an ordinary document's _design copy is dropped",
    input: { ...base, files: [f("index.md"), f("index.html"), f("_design/tokens.css")] },
    directory: false,
    paths: [["docs/plan.md", "index.md"]],
    left: [["index.html", "rendered"], ["_design/tokens.css", "generated"]],
  },
  {
    name: "a nested AGENTS.md is one more file, so a directory",
    input: { ...base, files: [f("index.md"), f("index.html"), f("sub/AGENTS.md")] },
    directory: true,
    paths: [["docs/plan/index.md", "index.md"], ["docs/plan/sub/AGENTS.md", "sub/AGENTS.md"]],
    left: [["index.html", "rendered"]],
  },
];

for (const row of table) {
  test(`layout: ${row.name}`, () => {
    const out = layoutOf(row.input);
    assert.equal(out.directory, row.directory);
    assert.deepEqual(out.paths.map((p) => [p.repoPath, p.rel]), row.paths);
    assert.deepEqual(out.left.map((l) => [l.rel, l.why]), row.left);
  });
}
