// SPDX-License-Identifier: Apache-2.0
// Front matter is read, kept out of the rendering, and the title rule survives it (SPEC §11).

const test = require("node:test");
const assert = require("node:assert/strict");

const { renderMarkdown, titleFromMarkdown, RENDERER_VERSION } = require("../lib/lib/markdown/render.js");
const { splitFrontMatter } = require("../lib/lib/markdown/frontmatter.js");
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
  const src = "﻿---\r\ntitle: B\r\n---\r\nBody\r\n";
  const { prefix, body, kind } = splitFrontMatter(src);
  assert.equal(kind, "yaml");
  assert.equal(prefix + body, src);
  assert.ok(prefix.startsWith("﻿"));
});
test("describe skips toml front matter", () =>
  assert.equal(describePage("markdown", "+++\ntitle = \"T\"\n+++\nFirst para.\n"), "First para."));
test("renderer version", () => assert.equal(RENDERER_VERSION, "markdown-it@14.3.3+bikeshed-2"));
