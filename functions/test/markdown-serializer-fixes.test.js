// SPDX-License-Identifier: Apache-2.0
// Hard breaks, table alignment and footnote labels survive a save (SPEC §11).

const test = require("node:test");
const assert = require("node:assert/strict");

const { renderMarkdown } = require("../lib/lib/markdown/render.js");
const { htmlToMarkdown } = require("../lib/lib/markdown/serialize.js");
const { spliceMarkdown } = require("../lib/lib/markdown/splice.js");

test("hard breaks survive", () => {
  for (const src of ["a\\\nb\n", "a  \nb\n"]) {
    const md = htmlToMarkdown(renderMarkdown(src).html);
    assert.equal(md, "a\\\nb\n");
    assert.equal(htmlToMarkdown(renderMarkdown(md).html), md);
  }
});

/** The input, its Markdown, and that Markdown saved once more: a save of a save changes nothing. */
function settles(html) {
  const md = htmlToMarkdown(html);
  assert.equal(htmlToMarkdown(renderMarkdown(md).html), md, `${JSON.stringify(html)} gives ${JSON.stringify(md)}, which does not settle`);
  return md;
}

test("a break with nothing after it in its block writes nothing", () => {
  // An empty line left by Enter, a Shift+Enter at the end of a line, two of them, the end of a list item.
  assert.equal(settles("<p><br></p>"), "\n");
  assert.equal(settles("<p>a<br></p>"), "a\n");
  assert.equal(settles("<p>a<br><br></p>"), "a\n");
  assert.equal(settles("<ul><li>a<br></li></ul>"), "- a\n");
  assert.equal(settles("<blockquote><p>q<br></p></blockquote>"), "> q\n");
  assert.equal(settles("<p>a</p><p><br></p><p>b</p>"), "a\n\nb\n");
  assert.equal(settles("<p><em>a<br></em> </p>"), "*a*\n");
  // A nested block ends the line too.
  assert.equal(settles("<ul><li>a<br><ul><li>b</li></ul></li></ul>"), "- a\n  - b\n");
  assert.equal(settles("<blockquote><p>a</p><br><p>b</p></blockquote>"), "> a\n>\n> b\n");
  assert.doesNotMatch(settles("<ol><li>a<br><p>b</p></li></ol>"), /\\/);
});

test("an empty line left by Enter adds nothing to a saved file", () => {
  // Chrome leaves <p><br></p> when Enter is pressed twice after a paragraph.
  const base = "First para\nwrapped.\n\nSecond.\n";
  const html = renderMarkdown(base).html.replace("<p>Second.</p>", "<p><br></p><p>Second.</p>");
  assert.deepEqual(spliceMarkdown(base, html), { markdown: base, spliced: true });
});

test("a break in a heading is a space", () => {
  assert.equal(settles("<h2>a<br>b</h2>"), "## a b\n");
  assert.equal(settles("<h2>a<br></h2>"), "## a\n");
});

test("a break in a table cell is a literal <br>", () => {
  const md = settles("<table><thead><tr><th>h</th></tr></thead><tbody><tr><td>a<br>b</td></tr></tbody></table>");
  assert.match(md, /^\| a<br>b \|$/m);
  assert.match(renderMarkdown(md).html, /<td>a<br>b<\/td>/);
  assert.match(settles("<table><thead><tr><th>h</th></tr></thead><tbody><tr><td>a<br></td></tr></tbody></table>"), /^\| a \|$/m);
});

test("a break between content is a backslash and a line break", () => {
  assert.equal(settles("<p>a<br>b</p>"), "a\\\nb\n");
  assert.equal(settles("<p>a<br><br>b</p>"), "a\\\n\\\nb\n");
  assert.equal(settles("<p>a<br><em>b</em></p>"), "a\\\n*b*\n");
  assert.equal(settles("<ul><li>a<br>b</li></ul>"), "- a\\\n  b\n");
  assert.equal(settles('<p><a href="https://example.com/">a<br>b</a></p>'), "[a\\\nb](https://example.com/)\n");
  // And they render as breaks.
  assert.match(renderMarkdown("- a\\\n  b\n").html, /<li>a<br>\nb<\/li>/);
  assert.match(renderMarkdown("[a\\\nb](https://example.com/)\n").html, /<a href="https:\/\/example\.com\/">a<br>\nb<\/a>/);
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

test("a non-breaking space after a last break is nothing, and a second save is identical", () => {
  const cases = [
    ["# T\n\nLast para.\n", "Last para.</p>", "Last para.<br>&nbsp;</p>"],
    ["- one\n- two\n", "two</li>", "two<br>&nbsp;</li>"],
  ];
  for (const [src, from, to] of cases) {
    const html = renderMarkdown(src).html;
    assert.ok(html.includes(from), "the sample holds the end it edits");
    const first = spliceMarkdown(src, html.replace(from, to)).markdown;
    assert.ok(!/\\\s*$/.test(first), `no trailing backslash in ${JSON.stringify(first)}`);
    const second = spliceMarkdown(first, renderMarkdown(first).html).markdown;
    assert.equal(second, first);
  }
});
