// SPDX-License-Identifier: Apache-2.0
// Front matter is read, kept out of the rendering, and the title rule survives it (SPEC §11).

const test = require("node:test");
const assert = require("node:assert/strict");

const { renderMarkdown, titleFromMarkdown, RENDERER_VERSION } = require("../lib/lib/markdown/render.js");
const { splitFrontMatter, frontMatterTitle } = require("../lib/lib/markdown/frontmatter.js");
const { describePage } = require("../lib/lib/describe.js");

test("front matter is not rendered and its title wins", () => {
  const src = "---\ntitle: \"FM Title\"\nlayout: post\n---\n\n# Body\n\nText.\n";
  const { html, title } = renderMarkdown(src);
  assert.doesNotMatch(html, /layout|<hr/);
  assert.match(html, /<h1>Body<\/h1>/);
  assert.equal(title, "FM Title");
});
test("toml front matter", () => assert.equal(titleFromMarkdown("+++\ntitle = \"T\"\n+++\n# H\n", "fb"), "T"));
test("a # inside a code fence is not the title", () =>
  assert.equal(titleFromMarkdown("```sh\n# install deps\n```\n\n# Real\n", "fb"), "Real"));
test("setext and fallback", () => {
  assert.equal(titleFromMarkdown("Real\n===\n", "fb"), "Real");
  assert.equal(titleFromMarkdown("no heading\n", "fb"), "fb");
});
test("an unclosed fence and a mid-document rule are not front matter", () => {
  assert.equal(splitFrontMatter("---\ntitle: x\n").kind, null);
  assert.match(renderMarkdown("Para\n\n---\n\ntitle: x\n").html, /<hr>/);
});
test("prefix + body is the source, BOM included", () => {
  const src = "\uFEFF---\r\ntitle: B\r\n---\r\nBody\r\n";
  const { prefix, body, kind } = splitFrontMatter(src);
  assert.equal(kind, "yaml");
  assert.equal(prefix + body, src);
  assert.ok(prefix.startsWith("\uFEFF"));
});
test("describe skips toml front matter", () =>
  assert.equal(describePage("markdown", "+++\ntitle = \"T\"\n+++\nFirst para.\n"), "First para."));
test("renderer version", () => assert.equal(RENDERER_VERSION, "markdown-it@14.3.3+bikeshed-2"));

test("the title reads through a BOM and CRLF line ends", () => {
  const src = "\uFEFF---\r\ntitle: Win Title\r\n---\r\n# H\r\n";
  assert.equal(titleFromMarkdown(src, "fb"), "Win Title");
  assert.equal(frontMatterTitle(splitFrontMatter(src).prefix), "Win Title");
});
test("single-quoted, double-quoted and bare yaml titles", () => {
  assert.equal(titleFromMarkdown("---\ntitle: 'It works'\n---\n# H\n", "fb"), "It works");
  assert.equal(titleFromMarkdown("---\ntitle: \"Dq\"\n---\n# H\n", "fb"), "Dq");
  assert.equal(titleFromMarkdown("---\ntitle: Plain words\n---\n# H\n", "fb"), "Plain words");
});
test("empty front matter is front matter, and the h1 names the page", () => {
  const s = splitFrontMatter("---\n---\n# H\n");
  assert.equal(s.kind, "yaml");
  assert.equal(s.prefix, "---\n---\n");
  assert.equal(titleFromMarkdown("---\n---\n# H\n", "fb"), "H");
});
test("a nested title key is not the title", () =>
  assert.equal(titleFromMarkdown("---\nmeta:\n  title: Nested\n---\n# H\n", "fb"), "H"));
test("front matter without a title falls through to the h1", () =>
  assert.equal(titleFromMarkdown("---\nlayout: post\n---\n# Heading\n", "fb"), "Heading"));
test("a closing fence at the end of the file needs no line break", () => {
  const src = "---\ntitle: End\n---";
  const s = splitFrontMatter(src);
  assert.equal(s.kind, "yaml");
  assert.equal(s.prefix, src);
  assert.equal(s.body, "");
});
test("a closed fence pair further down the page is not front matter", () => {
  const src = "Para\n\n---\ntitle: x\n---\n\nMore\n";
  assert.equal(splitFrontMatter(src).kind, null);
  assert.equal(titleFromMarkdown(src, "fb"), "fb");
});
