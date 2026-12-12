// SPDX-License-Identifier: Apache-2.0
// Hard breaks, table alignment and footnote labels survive a save (SPEC §11).

const test = require("node:test");
const assert = require("node:assert/strict");

const { renderMarkdown } = require("../lib/lib/markdown/render.js");
const { htmlToMarkdown } = require("../lib/lib/markdown/serialize.js");
const { spliceMarkdown } = require("../lib/lib/markdown/splice.js");
const { SLACK } = require("./slack.js");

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
  assert.ok(performance.now() - started < 5_000 * SLACK, `${Math.round(performance.now() - started)} ms`);
  // Text that looks like what stands in for a run is the page's own.
  const own = `\`\`\`\n0 a${" ".repeat(300)}b 7\n\`\`\`\n`;
  assert.equal(spliceMarkdown(own, renderMarkdown(own).html.replace("\uE001 a", "\uE001 c")).markdown, own.replace("\uE001 a", "\uE001 c"));
});

test("each footnote keeps its own line when one beside it is edited, and any other soft break is a space as before", () => {
  const edited = (source, from, to) => {
    const { html } = renderMarkdown(source);
    assert.ok(html.includes(from), from);
    return spliceMarkdown(source, html.replace(from, to)).markdown;
  };
  const notes = {
    "two": "C[^1][^2].\n\n[^1]: First.\n[^2]: Second.\n",
    "three, under a wrapped line": "C.\n\nSome words\n[^1]: First.\n[^n_a]: *Second*.\n[^3]: `Third`.\n",
    "in a quote": "> [^1]: First.\n> [^2]: Second.\n",
    "in a list": "- x\n- [^1]: First.\n  [^2]: Second.\n\nEnd.\n",
    "in a numbered list in a quote": "> 1. [^1]: First.\n>    [^2]: Second.\n",
    "in an alert": "> [!NOTE]\n> [^1]: First.\n> [^2]: Second.\n",
  };
  for (const [what, source] of Object.entries(notes)) {
    const want = source.replace("First.", "Uno.");
    assert.equal(edited(source, "First.", "Uno."), want, what);
    assert.equal(settles(renderMarkdown(want).html), want, what);
  }
  // A wrapped note is one line when it is edited, as any wrapped paragraph is, and so is a line that only holds a reference.
  assert.equal(edited("[^1]: First\ngoes on.\n[^2]: Second.\n", "First", "Uno"), "[^1]: Uno goes on.\n[^2]: Second.\n");
  assert.equal(edited("One line\ntwo lines\n[^1] and\n[ref]: text\n", "One line", "A line"), "A line two lines [^1] and \\[ref\\]: text\n");
  // A heading and a cell are one line each, and code keeps its own.
  assert.equal(settles("<h2>Head\n[^1]: First.</h2>"), "## Head [^1]: First.\n");
  assert.equal(settles("<table><thead><tr><th>Head\n[^1]: First.</th></tr></thead></table>"), "| Head [^1]: First. |\n| --- |\n");
  assert.equal(settles("<pre><code>x\n[^1]: First.\n</code></pre>"), "```\nx\n[^1]: First.\n```\n");
  // A break beside a note is one break, and a character of ours in somebody's page stays theirs.
  assert.equal(settles("<p>[^1]: First.<br>\n[^2]: Second.</p>"), "[^1]: First.\\\n[^2]: Second.\n");
  assert.equal(settles("<p>[^1]: First.\n[^2]: Second.</p>"), "[^1]: First. [^2]: Second.\n");
});

test("a comment in the author's HTML or in a line of text comes back where it was", () => {
  const sources = [
    '<div class="x">a <!-- c --> b</div>\n',
    "<div><section><p>a <!-- c --> b</p><ul><li><!-- d --></li></ul></section></div>\n",
    "<div><!-- c --></div>\n",
    "<div><pre>a <!-- c -->  b</pre></div>\n",
    '<div><svg viewBox="0 0 1 1"><!-- c --><path d="M0"></path></svg></div>\n',
    "<div><select><!-- c --><option>o</option></select></div>\n",
    "<div><table><!-- c --><tbody><tr><!-- d --><td>a</td></tr></tbody></table></div>\n",
    '<div><script>var a = "<!-- c -->";</script></div>\n',
    "Text <!-- c --> goes on, <!-- d -->\n",
    "Text <span>a <!-- c --> b</span> end.\n",
    "<kbd><!-- c --></kbd> y\n",
    "In <code>a <!-- c --> b</code>.\n",
    "<pre><code>a <!-- c -->\n  b</code></pre>\n",
    "- a <!-- c --> b\n- **<!-- d --> x**\n",
    "## Head <!-- c -->\n",
    "| h |\n| --- |\n| <kbd>a <!-- x \\| y --> b</kbd> |\n",
    "> <!-- c -->\n>\n> <!-- d -->\n>\n> x\n",
  ];
  for (const source of sources) assert.equal(settles(renderMarkdown(source).html), source);
  // A long run of spaces in one is its own, code or no code around it, and a tag in one opens nothing.
  const long = `<!-- <code>a${" ".repeat(300)}b -->\n`;
  for (const source of [long, `<div>${long.trim()}</div>\n`, `In \`a${" ".repeat(300)}b\` ${long}`]) assert.equal(settles(renderMarkdown(source).html), source);
  assert.equal(settles(`<!-- <code> --><p>a${" ".repeat(300)}b</p>`), "<!-- <code> -->\n\na b\n");
  // Edited beside it, too.
  const source = "Start.\n\n<div>\n<b>One</b> <!-- keep me --> two\n</div>\n";
  assert.equal(spliceMarkdown(source, renderMarkdown(source).html.replace("<b>One", "<b>Uno")).markdown, "Start.\n\n<div><b>Uno</b> <!-- keep me --> two</div>\n");
  // One with a blank line ends an HTML block, so it has its own, and one that would end a heading or stand in a table goes above it.
  assert.equal(settles("<div><p>a</p><!-- x\n\ny --><p>b</p></div>"), "<div><p>a</p>\n\n<!-- x\n\ny -->\n\n<p>b</p></div>\n");
  assert.equal(settles("<h2>Head <em>a <!-- x\ny --> b</em></h2>"), "<!-- x\ny -->\n\n## Head *a b*\n");
  assert.equal(settles("<table><thead><tr><!-- c --><th>h</th></tr></thead><tbody><!-- d --><tr><td>a</td></tr></tbody></table>"), "<!-- c -->\n\n<!-- d -->\n\n| h |\n| --- |\n| a |\n");
  // Markdown reads all of a line that begins with a comment as HTML, so the words after one begin a line of their own.
  assert.equal(settles("<p><!-- c --> a<em>b</em></p>"), "<!-- c -->\n\na*b*\n");
  assert.equal(settles("<p>a<br><!-- c --> b</p>"), "a\n\n<!-- c -->\n\nb\n");
  assert.equal(settles("<ul><li>a</li><!-- c --></ul>"), "- a\n\n<!-- c -->\n");
});

test("nothing parked while a page is converted reaches a saved file, wherever in a page a comment stands", () => {
  const { readFileSync, readdirSync } = require("node:fs");
  const { join } = require("node:path");
  const fixtures = join(__dirname, "fixtures", "markdown");
  const ours = "<div><p>a b</p><svg><g><path d=\"M0\"/></g></svg><select><option>o</option></select><textarea> t </textarea></div>\n\n<pre>a   b</pre>\n\n<div class=\"highlight-source-js\"><pre>x</pre></div>\n\nIn <kbd>K k</kbd> and <code>c c</code> [l](x).\n\n| <b>h</b> |\n|---|\n| a <i>b</i> c |\n\n[^1]: a\n[^2]: b\n\n`x" + " ".repeat(300) + "y`\n";
  const sources = [ours, readFileSync(join(__dirname, "..", "..", "content", "markdown-reference", "bundle", "index.md"), "utf8"), ...readdirSync(fixtures).filter((f) => f.endsWith(".md")).map((f) => readFileSync(join(fixtures, f), "utf8"))];
  let placed = 0;
  for (const source of sources) {
    const main = /<main>[\s\S]*<\/main>/.exec(renderMarkdown(source).html)[0];
    const step = source === ours ? 1 : 5;
    for (const body of ["C | d", "x\ny", "x\n\n  y"]) {
      for (let first = 0; first < step; first++) {
        // After a tag, and between two words. An alert's title is ours, and is written as its marker.
        let at = 0;
        const marks = [];
        const page = main.replace(/<!--[\s\S]*?-->|<p class="markdown-alert-title">.*?<\/p>|<(script|style|textarea)\b[\s\S]*?<\/\1>|>|(\w) (?=\w[^<>]*<)/g, (found, raw, word) => {
          if (raw || found.length > 4 || at++ % step !== first) return found;
          marks.push(`c${marks.length}:`);
          return `${word ? `${word} ` : found}<!-- ${marks[marks.length - 1]} ${body} -->${word ? " " : ""}`;
        });
        const markdown = htmlToMarkdown(page);
        assert.doesNotMatch(markdown, /data-md-comment|bshd-raw\(|[-]/);
        for (const mark of marks) assert.ok(markdown.includes(`<!-- ${mark} `), `${mark} of ${JSON.stringify(page.slice(page.indexOf(mark) - 80, page.indexOf(mark) + 40))}`);
        placed += marks.length;
      }
    }
  }
  assert.ok(placed > 1000, `${placed} comments`);
});

test("a template keeps what it holds when the page also has a comment, or notes on consecutive lines", () => {
  // Both are read from a parsed tree, and the parser's own copy of a tree leaves a template's contents out.
  const template = "<template>\n<b>t</b>\n</template>";
  for (const beside of ["<!-- licence -->", "[^1]: First source.\n[^2]: Second source."]) {
    for (const held of [template, `<div>\n${template}\n</div>`]) {
      const source = `${beside}\n\nEdit me.\n\n${held}\n\nEnd.\n`;
      const html = renderMarkdown(source).html;
      assert.match(htmlToMarkdown(html), /<template>\s*<b>t<\/b>\s*<\/template>/);
      assert.equal(spliceMarkdown(source, html.replace("Edit me", "Edited me")).markdown, source.replace("Edit me", "Edited me"));
    }
  }
});
