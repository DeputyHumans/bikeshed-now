// SPDX-License-Identifier: Apache-2.0
// Hard breaks, table alignment and footnote labels survive a save (SPEC §11).

const test = require("node:test");
const assert = require("node:assert/strict");

const { renderMarkdown } = require("../lib/lib/markdown/render.js");
const { htmlToMarkdown } = require("../lib/lib/markdown/serialize.js");

test("hard breaks survive", () => {
  for (const src of ["a\\\nb\n", "a  \nb\n"]) {
    const md = htmlToMarkdown(renderMarkdown(src).html);
    assert.equal(md, "a\\\nb\n");
    assert.equal(htmlToMarkdown(renderMarkdown(md).html), md);
  }
});

test("table alignment survives", () => {
  const md = htmlToMarkdown(renderMarkdown("| a | b | c |\n|:--|:-:|--:|\n| 1 | 2 | 3 |\n").html);
  assert.match(md, /\|\s*:-+\s*\|\s*:-+:\s*\|\s*-+:\s*\|/);
});

test("footnote labels are text, not links, and are written back unescaped", () => {
  const src = "Text[^1].\n\n[^1]: Note.\n";
  const html = renderMarkdown(src).html;
  assert.doesNotMatch(html, /href="Note\."/);
  assert.match(html, /\[\^1\]: Note\./);
  assert.equal(htmlToMarkdown(html), src);
});

test("a link reference definition still works", () => {
  const html = renderMarkdown("[a][x]\n\n[x]: https://example.com\n").html;
  assert.match(html, /href="https:\/\/example\.com"/);
});

test("other brackets stay escaped", () => {
  const md = htmlToMarkdown("<p>a \\[b\\] [c]</p>");
  assert.match(md, /\\\[c\\\]/);
});

test("literal [^1] followed by ( or [ is not unescaped into a link", () => {
  const a = htmlToMarkdown(renderMarkdown("\\[^1\\](x)\n").html);
  assert.doesNotMatch(a, /(^|[^\\])\[\^1\]\(/);
  assert.doesNotMatch(renderMarkdown(a).html, /<a /);
  const src = "a \\[^1\\][b]\n\n[b]: https://example.com\n";
  const b = htmlToMarkdown(renderMarkdown(src).html);
  assert.doesNotMatch(renderMarkdown(b).html, /<a href="https:\/\/example\.com">\^1/);
});

test("an authored HTML table gains no align attribute", () => {
  // The parser adds <tbody> today, with or without this change; the cell is what matters.
  const src = '<table><tr><td style="text-align:right">x</td></tr></table>\n';
  assert.equal(htmlToMarkdown(renderMarkdown(src).html), '<table><tbody><tr><td style="text-align:right">x</td></tr></tbody></table>\n');
});
