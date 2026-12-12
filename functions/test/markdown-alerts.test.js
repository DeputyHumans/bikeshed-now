// SPDX-License-Identifier: Apache-2.0
// GitHub alerts render as styled blockquotes and are written back as Markdown (SPEC §11).

const test = require("node:test");
const assert = require("node:assert/strict");

const { renderMarkdown } = require("../lib/lib/markdown/render.js");
const { htmlToMarkdown } = require("../lib/lib/markdown/serialize.js");
const { MARKDOWN_THEME_CSS, MARKDOWN_DESIGN_THEME_CSS } = require("../lib/lib/markdown/theme.js");

for (const t of ["NOTE", "TIP", "IMPORTANT", "WARNING", "CAUTION"]) {
  test(`${t} renders and round-trips`, () => {
    const src = `> [!${t}]\n> Useful.\n`;
    const html = renderMarkdown(src).html;
    assert.match(html, new RegExp(`<blockquote class="markdown-alert markdown-alert-${t.toLowerCase()}">`));
    assert.match(html, /<p class="markdown-alert-title">/);
    assert.doesNotMatch(html, /\[!/);
    const md = htmlToMarkdown(html);
    assert.equal(md, src);
    assert.equal(htmlToMarkdown(renderMarkdown(md).html), md);
  });
}
test("the title is the capitalised type", () => {
  assert.match(renderMarkdown("> [!warning]\n> x\n").html, /<p class="markdown-alert-title">Warning<\/p>/);
});
test("a lower-case marker is written back in capitals", () =>
  assert.equal(htmlToMarkdown(renderMarkdown("> [!tip]\n> x\n").html), "> [!TIP]\n> x\n"));
test("a marker on the same line as text is a plain blockquote", () =>
  assert.doesNotMatch(renderMarkdown("> [!NOTE] same line\n").html, /<(blockquote|p) class="markdown-alert/));
test("an unknown type is a plain blockquote", () =>
  assert.doesNotMatch(renderMarkdown("> [!DANGER]\n> x\n").html, /<(blockquote|p) class="markdown-alert/));
test("a marker that is not first is a plain blockquote", () =>
  assert.doesNotMatch(renderMarkdown("> intro\n>\n> [!NOTE]\n> x\n").html, /<(blockquote|p) class="markdown-alert/));
test("a plain blockquote is unchanged", () => assert.equal(htmlToMarkdown(renderMarkdown("> quote\n").html), "> quote\n"));
test("several paragraphs and inline formatting survive", () => {
  const src = "> [!IMPORTANT]\n> First **bold** line.\n>\n> Second `code`.\n";
  const md = htmlToMarkdown(renderMarkdown(src).html);
  assert.equal(md, src);
  assert.equal(htmlToMarkdown(renderMarkdown(md).html), md);
});
test("a marker line with text after it in the same paragraph keeps the rest", () => {
  const html = renderMarkdown("> [!NOTE]\n> a\n> b\n").html;
  assert.match(html, /<p>a\nb<\/p>/);
});
test("an alert first in the document keeps one preamble section", () => {
  const html = renderMarkdown("> [!NOTE]\n> x\n\n# H\n").html;
  assert.equal((html.match(/<section id="preamble">/g) || []).length, 1);
  assert.equal(htmlToMarkdown(html), "> [!NOTE]\n> x\n\n# H\n");
});
test("both themes style alerts", () => {
  assert.match(MARKDOWN_THEME_CSS, /\.markdown-alert/);
  assert.match(MARKDOWN_DESIGN_THEME_CSS, /\.markdown-alert/);
  assert.match(MARKDOWN_THEME_CSS, /\.markdown-alert-title/);
  assert.match(MARKDOWN_DESIGN_THEME_CSS, /\.markdown-alert-title/);
});
