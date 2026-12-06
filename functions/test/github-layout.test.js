// SPDX-License-Identifier: Apache-2.0
// Where a synced item's files go in a repository, and which of its files are never sent (SPEC §27).

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { layoutOf, DESIGN_WRITTEN: written } = require("../lib/lib/github/layout.js");
const { leftOut } = require("../lib/lib/github/inbound.js");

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
    name: "a root AGENTS.md makes a directory even when it is the only file, which the count rule alone would not",
    input: { ...base, sourceEntry: "AGENTS.md", files: [f("AGENTS.md"), f("index.html")] },
    directory: true,
    paths: [["docs/plan/AGENTS.md", "AGENTS.md"]],
    left: [["index.html", "rendered"]],
  },
  {
    name: "a nested AGENTS.md is no root AGENTS.md: a lone page named so stays a file",
    input: { ...base, sourceEntry: "sub/AGENTS.md", files: [f("sub/AGENTS.md"), f("index.html")] },
    directory: false,
    paths: [["docs/plan.md", "sub/AGENTS.md"]],
    left: [["index.html", "rendered"]],
  },
  {
    name: "two files differing only in case: the later one is left",
    input: { ...base, files: [f("index.md"), f("index.html"), f("a.png"), f("A.png")] },
    directory: true,
    paths: [["docs/plan/index.md", "index.md"], ["docs/plan/a.png", "a.png"]],
    left: [["index.html", "rendered"], ["A.png", "name"]],
  },
  {
    name: "a directory and a file whose names differ only in case collide",
    input: { ...base, files: [f("index.md"), f("index.html"), f("img"), f("IMG/a.png")] },
    directory: true,
    paths: [["docs/plan/index.md", "index.md"], ["docs/plan/img", "img"]],
    left: [["index.html", "rendered"], ["IMG/a.png", "name"]],
  },
  {
    name: "segments a clone cannot hold are left",
    input: { ...base, files: [f("index.md"), f("index.html"), f("a:b.png"), f("CON.txt"), f("dir/x."), f("dir/y ")] },
    directory: false,
    paths: [["docs/plan.md", "index.md"]],
    left: [["index.html", "rendered"], ["a:b.png", "name"], ["CON.txt", "name"], ["dir/x.", "name"], ["dir/y ", "name"]],
  },
  {
    name: "the page is kept when another file collides with it",
    input: { ...base, files: [f("INDEX.md"), f("index.md"), f("index.html")] },
    directory: false,
    paths: [["docs/plan.md", "index.md"]],
    left: [["index.html", "rendered"], ["INDEX.md", "name"]],
  },
  {
    name: "a page whose own path cannot be held leaves everything",
    input: { ...base, sourceEntry: "a:b.md", files: [f("a:b.md"), f("index.html"), f("img.png")] },
    directory: false,
    paths: [],
    left: [["index.html", "rendered"], ["a:b.md", "name"], ["img.png", "name"]],
  },
  {
    name: "a directory shape keeps a document a directory once its version holds only its page",
    input: { ...base, shape: "directory", files: [f("index.md"), f("index.html")] },
    directory: true,
    paths: [["docs/plan/index.md", "index.md"]],
    left: [["index.html", "rendered"]],
  },
  {
    name: "a file shape changes nothing: a document that grows is a directory",
    input: { ...base, shape: "file", files: [f("index.md"), f("index.html"), f("a.png")] },
    directory: true,
    paths: [["docs/plan/index.md", "index.md"], ["docs/plan/a.png", "a.png"]],
    left: [["index.html", "rendered"]],
  },
  {
    name: "a directory shape whose page cannot be held is still a directory, with nothing laid out",
    input: { ...base, shape: "directory", sourceEntry: "a:b.md", files: [f("a:b.md"), f("index.html")] },
    directory: true,
    paths: [],
    left: [["index.html", "rendered"], ["a:b.md", "name"]],
  },
  {
    name: "a template's directory is its name verbatim, a page's extension and all",
    input: { ...base, kind: "template", format: "html", fileName: "notes.md", entry: "index.html", sourceEntry: undefined, files: [f("index.html"), f("AGENTS.md")] },
    directory: true,
    paths: [["docs/notes.md/index.html", "index.html"], ["docs/notes.md/AGENTS.md", "AGENTS.md"]],
    left: [],
  },
  {
    name: "a design's directory is its name verbatim too",
    input: { ...base, kind: "design", format: "html", fileName: "brand.html", entry: "index.html", sourceEntry: "DESIGN.md", files: [f("DESIGN.md"), f("index.html")] },
    directory: true,
    paths: [["docs/brand.html/DESIGN.md", "DESIGN.md"]],
    left: [["index.html", "generated"]],
  },
  {
    name: "a trailing or doubled slash in dir makes no empty segment",
    input: { ...base, dir: "docs//sub/", files: [f("index.md"), f("index.html")] },
    directory: false,
    paths: [["docs/sub/plan.md", "index.md"]],
    left: [["index.html", "rendered"]],
  },
  // A page that came from GitHub loose stays one file at its path (ruling 4b-R19).
  {
    name: "a loose template is one file at its path, never a directory of its name",
    input: { ...base, kind: "template", fileName: "notes.md", loose: { base: "docs", copies: [], at: {} }, files: [f("index.md"), f("index.html")] },
    directory: false,
    paths: [["docs/notes.md", "index.md"]],
    left: [["index.html", "rendered"]],
  },
  {
    name: "a loose HTML template is one file too",
    input: { ...base, kind: "template", format: "html", fileName: "card.html", entry: "index.html", sourceEntry: undefined, loose: { base: "docs", copies: [], at: {} }, files: [f("index.html"), f("_design/design.css")] },
    directory: false,
    paths: [["docs/card.html", "index.html"]],
    left: [["_design/design.css", "generated"]],
  },
  {
    name: "a loose page's other file goes beside it under its base, and it stays one file",
    input: { ...base, loose: { base: "docs", copies: [], at: {} }, files: [f("index.md"), f("index.html"), f("img/a.png")] },
    directory: false,
    paths: [["docs/plan.md", "index.md"], ["docs/img/a.png", "img/a.png"]],
    left: [["index.html", "rendered"]],
  },
  {
    name: "a loose page moved goes where Bikeshed has it, a file it holds stays at its recorded path, and a copy is never sent",
    input: {
      ...base, dir: "notes", loose: { base: "docs", copies: ["shared/b.png"], at: { "img/a.png": "docs/img/a.png" } },
      files: [f("index.md"), f("index.html"), f("img/a.png"), f("img/new.png"), f("shared/b.png")],
    },
    directory: false,
    paths: [["notes/plan.md", "index.md"], ["docs/img/a.png", "img/a.png"], ["docs/img/new.png", "img/new.png"]],
    left: [["index.html", "rendered"], ["shared/b.png", "copy"]],
  },
  {
    name: "a loose page never sends two files to one path: a recorded place, or its page's, keeps it, and the other is left",
    input: {
      ...base, loose: { base: "docs", copies: [], at: { "x/a.png": "docs/a.png" } },
      files: [f("index.md"), f("index.html"), f("x/a.png"), f("A.png"), f("plan.md")],
    },
    directory: false,
    paths: [["docs/plan.md", "index.md"], ["docs/a.png", "x/a.png"]],
    left: [["index.html", "rendered"], ["A.png", "name"], ["plan.md", "name"]],
  },
  {
    name: "a loose page's directory shape changes nothing: it stays one file",
    input: { ...base, shape: "directory", loose: { base: "docs", copies: [], at: {} }, files: [f("index.md"), f("index.html")] },
    directory: false,
    paths: [["docs/plan.md", "index.md"]],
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

test("layout: what a design's build writes is one rule, which ingest leaves out of a design as the send does", () => {
  assert.equal(typeof written, "function");
  for (const rel of ["index.html", "exports/a.css", "_design/x.css", "DESIGN.md", "sub/index.html", "fonts/a.woff2", "exportsx.css"]) {
    const sent = layoutOf({ ...base, kind: "design", format: "html", fileName: "brand", entry: "index.html", sourceEntry: "DESIGN.md", files: [f("DESIGN.md"), ...(rel === "DESIGN.md" ? [] : [f(rel)])] });
    assert.equal(written(rel), sent.left.some((l) => l.rel === rel && l.why === "generated"), rel);
    assert.equal(leftOut(rel, "design"), written(rel), rel);
  }
});
