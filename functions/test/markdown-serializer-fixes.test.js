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

test("a pipe anywhere in a table cell stays in its cell, and the cells after it stay on the page", () => {
  const cells = [
    "`x \\| y`", "a \\| b", "a \\\\\\| b", "[a \\| b](https://e.com/x)", '[a](https://e.com/ "t \\| u")', '![a \\| b](https://e.com/p.png "q \\| r")',
    "<kbd>a \\| b</kbd>", '<span title="x \\| y">z</span>', "`a\\\\|`", "`` a`b \\| c ``", "`\\\\\\| z`", "**a \\| b**", "~~a \\| b~~", "<!-- a \\| b -->x",
    "&#124;", "a<br>`c \\| d`", "<script>a\\|\\|b</script>",
  ];
  for (const cell of cells) {
    const src = `Words.\n\n| h | k |\n| --- | --- |\n| ${cell} | keep me |\n`;
    const html = renderMarkdown(src).html;
    const saved = htmlToMarkdown(html);
    assert.equal(renderMarkdown(saved).html, html, saved);
    assert.equal(htmlToMarkdown(renderMarkdown(saved).html), saved, "a save of a save changes nothing");
    assert.match(saved, /\| keep me \|\n$/);
    // Edited elsewhere, the table keeps its bytes; edited beside it, the cell still holds.
    assert.equal(spliceMarkdown(src, html.replace("Words.", "Others.")).markdown, src.replace("Words.", "Others."));
    assert.equal(renderMarkdown(spliceMarkdown(src, html.replace("keep me", "kept")).markdown).html, html.replace("keep me", "kept"), cell);
  }
});

test("a footnote's label keeps its underscores, and one that would be emphasis is still escaped", () => {
  for (const src of ["A claim[^n_a], and[^a_b_c] *this_is*.\n\n[^n_a]: Source_one.\n", "A claim[^1].\n"]) {
    assert.equal(htmlToMarkdown(renderMarkdown(src).html).replace(/\\_(?=is|one)/g, "_"), src);
  }
  for (const label of ["[^_x_]", "[^__x__]", "[^x_]", "[^a*b]"]) {
    const html = renderMarkdown(`A ${label.replace(/[_*]/g, "\\$&")} b.`).html;
    assert.equal(renderMarkdown(htmlToMarkdown(html)).html, html, label);
  }
});

test("a comment in a table cell keeps the spaces beside it, and one outside a table its own lines", () => {
  for (const cell of ["one <!-- c --> two", "one<!-- c -->two", "<!-- c --> x", "x <!-- a \\| b -->", "**b** <!----> y"]) {
    const src = `| h | k |\n| --- | --- |\n| ${cell} | z |\n\nUnder.\n\n<!-- apart -->\n`;
    assert.equal(htmlToMarkdown(renderMarkdown(src).html), src, cell);
  }
});

test("a cell the editor left blocks in is still one row", () => {
  const table = (cell) => `<table><thead><tr><th>a</th><th>b</th></tr></thead><tbody><tr><td>${cell}</td><td>keep me</td></tr></tbody></table>`;
  assert.equal(htmlToMarkdown(table("<p>x</p><p>y | z</p>")), "| a | b |\n| --- | --- |\n| x<br>y \\| z | keep me |\n");
  assert.equal(htmlToMarkdown(table("x<!-- two\nlines -->")), "| a | b |\n| --- | --- |\n| x<!-- two<br>lines --> | keep me |\n");
});

test("a page saved untouched is its source, whatever raw HTML the serializer spells its own way each time", () => {
  const { readFileSync } = require("node:fs");
  const { join } = require("node:path");
  for (const at of ["docs/architecture/spec.md", "docs/acf/backlog/recovery-runbook.md", "docs/snapshots/planning/20261128-templates-and-designs-tasks.md"]) {
    const doc = readFileSync(join(__dirname, "..", "..", at), "utf8");
    assert.ok(spliceMarkdown(doc, renderMarkdown(doc).html).markdown === doc, at);
  }
});

test("the ends of lines and texts are trimmed as the patterns they replace trimmed them", () => {
  const { trimLineEnds, trimFinalNewlines } = require("../lib/lib/markdown/trim.js");
  const alphabet = ["a", " ", "\t", "\n", "\r", " ", " ", "  ", "\n\n"];
  let seed = 11;
  const next = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff);
  for (let i = 0; i < 20_000; i++) {
    const text = Array.from({ length: next() % 12 }, () => alphabet[(next() >> 8) % alphabet.length]).join("");
    assert.equal(trimLineEnds(text), text.replace(/[ \t]+$/gm, ""), JSON.stringify(text));
    assert.equal(trimFinalNewlines(text), text.replace(/\n+$/, ""), JSON.stringify(text));
  }
});

test("eighty thousand spaces in code cost a save nothing to speak of, and every one is kept", () => {
  const run = " ".repeat(80_000);
  const samples = [`\`\`\`\na${run}b\n\`\`\`\n`, `Code \`a${run}b\`.\n`, `Code \`${run}b\`.\n`, `| a |\n| --- |\n| \`x${"\t ".repeat(40_000)}y\` |\n`];
  const started = performance.now();
  for (const sample of samples) {
    const src = `Words.\n\n${sample}`;
    const html = renderMarkdown(src).html;
    assert.ok(renderMarkdown(htmlToMarkdown(html)).html === html, "as many as there were");
    assert.ok(spliceMarkdown(src, html.replace("Words.", "Others.")).markdown === src.replace("Words.", "Others."));
  }
  assert.ok(performance.now() - started < 5_000, `${Math.round(performance.now() - started)} ms`);
  // Text that looks like what stands in for a run is the page's own.
  const own = `\`\`\`\n0 a${" ".repeat(300)}b 7\n\`\`\`\n`;
  assert.equal(spliceMarkdown(own, renderMarkdown(own).html.replace("\uE001 a", "\uE001 c")).markdown, own.replace("\uE001 a", "\uE001 c"));
});
