// SPDX-License-Identifier: Apache-2.0
// DESIGN.md, VOICE.md and AGENTS.md go through the editor and come back as themselves (SPEC §25, §26).

const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync, readdirSync, existsSync } = require("node:fs");
const { join } = require("node:path");

const { sourceToHtml, htmlToSource, isEditableFile } = require("../lib/lib/design/sourcefile.js");

const ROOT = join(__dirname, "..", "..");
const sources = [
  ["fixtures/acme/DESIGN.md", readFileSync(join(__dirname, "fixtures", "design", "acme", "DESIGN.md"), "utf8")],
  ...readdirSync(join(ROOT, "content", "designs")).flatMap((c) => (existsSync(join(ROOT, "content", "designs", c, "folder.json")) ? readdirSync(join(ROOT, "content", "designs", c)).map((d) => join(c, d)) : [])).flatMap((d) =>
    ["DESIGN.md", "VOICE.md", "AGENTS.md"]
      .map((f) => join(ROOT, "content", "designs", d, "bundle", f))
      .filter((p) => existsSync(p))
      .map((p) => [p.slice(ROOT.length + 1), readFileSync(p, "utf8")]),
  ),
];

test("only a design's sources and instructions for agents open in the source editor", () => {
  assert.deepEqual(["DESIGN.md", "VOICE.md", "AGENTS.md", "index.md", "../DESIGN.md"].map(isEditableFile), [true, true, true, false, false]);
});

test("the front matter is shown as a YAML block the editor can change", () => {
  const html = sourceToHtml("---\nname: Acme\ncolors:\n  primary: \"#1A4D8F\"\n---\n\n## Overview\n\nCalm.\n", "Acme");
  assert.match(html, /<pre><code class="language-yaml">name: Acme\ncolors:\n  primary: &quot;#1A4D8F&quot;\n<\/code><\/pre>/);
  assert.match(html, /<h2>Overview<\/h2>/);
});

test("a file saved untouched is the file it was made from, for every built-in source", () => {
  assert.ok(sources.length >= 10, `${sources.length} sources`);
  for (const [name, original] of sources) {
    assert.equal(htmlToSource(sourceToHtml(original, "x"), original), original, name);
  }
});

test("an edited token goes back into the front matter, and nothing else moves", () => {
  const original = "---\nname: Acme\ncolors:\n  primary: \"#1A4D8F\"\n---\n\n## Overview\n\nCalm.\n";
  const edited = sourceToHtml(original, "Acme").replace("#1A4D8F", "#0F3D78");
  assert.equal(htmlToSource(edited, original), original.replace("#1A4D8F", "#0F3D78"));
});

test("a token edited in a file with tables changes that token and not one table", () => {
  // The serializer writes a table's rule row its own way; a part left alone is kept as written.
  const [, original] = sources.find(([name]) => name === "content/designs/quiet-and-classic/accessible/bundle/DESIGN.md");
  assert.match(original, /\|---\|---\|---\|/);
  const edited = sourceToHtml(original, "x").replace("#0b4a9e", "#0a4590");
  assert.equal(htmlToSource(edited, original), original.replace('primary: "#0b4a9e"', 'primary: "#0a4590"'));
});

test("a file with no front matter is plain Markdown both ways", () => {
  const agents = "# Instructions for agents\n\n## Rules\n\n- Recheck every total after any edit.\n";
  assert.equal(htmlToSource(sourceToHtml(agents, "x"), agents), agents);
});
