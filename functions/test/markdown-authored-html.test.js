// SPDX-License-Identifier: Apache-2.0
// A save leaves an author's raw HTML alone where the edit was elsewhere, and lets go of what a person deleted (SPEC §11).

const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const { renderMarkdown } = require("../lib/lib/markdown/render.js");
const { htmlToMarkdown } = require("../lib/lib/markdown/serialize.js");
const { spliceMarkdown } = require("../lib/lib/markdown/splice.js");
const { SLACK } = require("./slack.js");

/** Raw HTML as repositories write it, each a block of its own or several. */
const AUTHORED = {
  "a line break": "<br>",
  "a named place": '<a name="install"></a>',
  "a drawing on one line": '<svg width="1" height="1"><path d="M0 0"/></svg>',
  "a drawing over lines": '<svg width="1" height="1">\n  <path d="M0 0"/>\n</svg>',
  "a space": "&nbsp;",
  "a fold with Markdown in it": "<details>\n<summary>More</summary>\n\nInside `x`,\nwrapped.\n\n</details>",
  "a fold with an empty line in its code": "<details open>\n<summary><b>Run</b></summary>\n\n```sh\none\n\ntwo\n```\n\n* a\n* b\n\n</details>",
  "folds side by side": "<details>\n<summary>One</summary>\n\nA.\n\n</details>\n\n<details>\n<summary>Two</summary>\n\nB.\n\n</details>\n\n<details><summary>Three</summary>C.</details>",
  "a fold in a fold": "<details>\n<summary>Out</summary>\n\nA.\n\n<details>\n<summary>In</summary>\n\nB.\n\n</details>\n\n</details>",
  "a centred heading": '<div align="center">\n\n# Name\n\n[![build](https://a.example/b.svg)](https://a.example)\n\n</div>',
  "a centred paragraph": '<div align="center">\n\nPlain,\nwrapped.\n\n</div>',
  "a section of the author's": '<section id="q">\n\nHi.\n\n</section>',
  "an HTML table with Markdown in it": "<table>\n<tr><td>\n\n**a**\n\n</td></tr>\n</table>",
  "a tag Markdown doesn't know": "<notes>\n\n- a\n- b:\n  - c\n\n</notes>",
  "a closing tag alone": "</div>",
  "a place never closed": '<a name="i"/>\n\n## Install\n\nText one.\n\nText two.',
  "a place never closed, straight above a heading": '<a name="i"/>\n## Install\n\nText.',
  "places never closed, in headings": '## <a name="a"/>One\n\ntext\n\n## <a name="b"/>Two\n\ntext',
  "places never closed, in a list": '* <a name="a"/>One\n* <a name="b"/>Two',
  "a place around blocks": '<a name="a">\n\n## One\n\n</a>',
  "one place named twice": '<a name="x"></a>\n\nsame\n\n<a name="x"></a>\n\nother',
  "items that hold a drawing or an empty element": '* a\n* <svg width="1"><path d="M0"/></svg>\n* <i class="fa"></i>\n\nbetween\n\n1. a\n2. <span id="s"></span>',
  "a place never closed above code, and a heading above code": '## A\n\n<a name="i"/>\n\n### Opts\n\n```\none\n```\n\n## B\n\ntext *x*\n\n- l',
  "a place never closed above a list that ends in code": '<a name="i"/>\n\n- A\n\n  ```\n  one\n  ```\n\n## B',
  "a place straight in a list": '<ul>\n<a name="x"></a>\n<li>One</li>\n<li>Two</li>\n</ul>',
  "a place straight in a numbered list, never closed": '<ol>\n<a name="x"/>\n<li>One</li>\n<li>Two</li>\n</ol>',
  "a place shown as code, twice": '~~~\n<a name="x"></a>\n~~~\n\n~~~\n<a name="x"></a>\n~~~\n\n    <a name="x"></a>',
  "an element that names a place again": '<a name="x"></a>\n\nsame\n\n<div><a name="x"></a>words</div>',
  "a quote that holds an empty element": '> <span id="s"></span>',
};

const AT = {
  between: (html) => `# T\n\nThe word WORDA.\n\n${html}\n\nTwo\nlines.\n\n* a star\n* list\n`,
  first: (html) => `${html}\n\nTwo\nlines.\n\nThe word WORDA.\n`,
  last: (html) => `The word WORDA.\n\nTwo\nlines.\n\n${html}\n`,
};

for (const [name, html] of Object.entries(AUTHORED)) {
  test(`a word edited elsewhere leaves ${name} as written`, () => {
    for (const [where, page] of Object.entries(AT)) {
      const src = page(html);
      const edited = renderMarkdown(src).html.replace("WORDA", "WORDB");
      assert.deepEqual(spliceMarkdown(src, edited), { markdown: src.replace("WORDA", "WORDB"), spliced: true }, where);
    }
  });
}

test("an AGENTS.md keeps its tags, the second cut off by the heading after it, when a word beneath them changes", () => {
  const src = "<!-- licence -->\n\n<notes>\n\n- a\n- b\n\n</notes>\n\n<work>\n\n## What\n\nThe word WORDA.\n\n## Who\n\nTwo\nlines.\n\n</work>\n";
  assert.deepEqual(spliceMarkdown(src, renderMarkdown(src).html.replace("WORDA", "WORDB")), { markdown: src.replace("WORDA", "WORDB"), spliced: true });
});

test("the reference document's fold and script stay as written when a word elsewhere changes", () => {
  const src = readFileSync(join(__dirname, "..", "..", "content", "markdown-reference", "bundle", "index.md"), "utf8");
  const from = "which is rarer than you would think.";
  assert.equal(src.split(from).length, 2);
  const to = "which is scarcer than you would think.";
  assert.equal(spliceMarkdown(src, renderMarkdown(src).html.replace(from, to)).markdown, src.replace(from, to));
});

test("what a person deletes goes, beside an edit or alone", () => {
  const gone = {
    "a named place": /<p>?<a name="install"><\/a><\/p>\n/,
    "a drawing on one line": /<p><svg[\s\S]*?<\/svg><\/p>\n/,
    "a fold with Markdown in it": /<details>[\s\S]*?<\/details>\n/,
    "a centred paragraph": /<div align="center">[\s\S]*?<\/div>\n/,
    "a tag Markdown doesn't know": /<notes>[\s\S]*?<\/notes>\n/,
  };
  for (const [name, part] of Object.entries(gone)) {
    const src = AT.between(AUTHORED[name]);
    const html = renderMarkdown(src).html;
    assert.match(html, part, name);
    const without = src.replace(`${AUTHORED[name]}\n\n`, "");
    assert.equal(spliceMarkdown(src, html.replace(part, "")).markdown, without, `${name}, alone`);
    assert.equal(spliceMarkdown(src, html.replace(part, "").replace("WORDA", "WORDB")).markdown, without.replace("WORDA", "WORDB"), `${name}, beside an edit`);
  }
});

test("a fold a person edited is written again, once, and nothing of the old one stays beside it", () => {
  const src = AT.between(AUTHORED["a fold with Markdown in it"]);
  const { markdown } = spliceMarkdown(src, renderMarkdown(src).html.replace("Inside", "Within"));
  assert.equal(markdown, src.replace(AUTHORED["a fold with Markdown in it"], "<details><summary>More</summary><p>Within <code>x</code>, wrapped.</p></details>"));
  // Its old tags are no part of the page, so they don't cost the page's other HTML its place.
  const beside = src.replace("Two\n", "<br>\n\nTwo\n");
  assert.equal(spliceMarkdown(beside, renderMarkdown(beside).html.replace("Inside", "Within")).markdown, markdown.replace("Two\n", "<br>\n\nTwo\n"));
});

test("a page saved again and again keeps its size, whatever its places hold", () => {
  for (const name of ["a place never closed", "places never closed, in headings", "places never closed, in a list", "a place around blocks"]) {
    let markdown = AT.between(AUTHORED[name]);
    // Every block is written again the first time, as an edit of each would.
    markdown = htmlToMarkdown(renderMarkdown(markdown).html);
    const once = markdown;
    for (let i = 0; i < 4; i++) markdown = htmlToMarkdown(renderMarkdown(markdown).html);
    assert.equal(markdown, once, name);
    assert.equal(once.match(/<a name="a"/g)?.length ?? 1, 1, name);
  }
});

test("code edited under a place never closed stays code, and what follows it stays out", () => {
  const src = '## A\n\n<a name="i"/>\n\n```\nqone\n```\n\n## B\n\ntext *x*\n\n- l\n';
  const { markdown } = spliceMarkdown(src, renderMarkdown(src).html.replace("qone", "QONE"));
  assert.match(markdown, /^<a name="i"[^\n]*>\n\n```\nQONE\n+```\n\n## B\n\ntext \*x\*\n\n- l\n$/m);
  assert.equal(markdown.match(/<a /g).length, 1);
});

test("a quote a person deletes goes, its tags with it, though its words stand elsewhere too", () => {
  const src = "The word WORDA.\n\n<blockquote>\n\nsame\n\n</blockquote>\n\nsame\n";
  const html = renderMarkdown(src).html.replace(/<blockquote>[\s\S]*?<\/blockquote>\n/, "").replace("WORDA", "WORDB");
  assert.equal(spliceMarkdown(src, html).markdown, "The word WORDB.\n\nsame\n");
});

test("a block found only by how it reads back doesn't cost the rest of the page its lines", () => {
  const src = "The word WORDA.\n\n<h1><p>Name</p></h1>\n\nSee Message<Awesome> here\nwrapped.\n\n* star\n* list\n";
  const r = spliceMarkdown(src, renderMarkdown(src).html.replace("WORDA", "WORDB"));
  assert.equal(r.spliced, true);
  assert.ok(r.markdown.endsWith("\n\n* star\n* list\n"), r.markdown);
});

test("a named place and a drawing alone in a paragraph are written back, and an empty paragraph isn't", () => {
  assert.equal(htmlToMarkdown('<h2><a name="q"></a>Title</h2>'), '## <a name="q"></a>Title\n');
  assert.equal(htmlToMarkdown('<p>a<a id="q"></a>b</p>'), 'a<a id="q"></a>b\n');
  assert.equal(htmlToMarkdown('<p>x</p><p><svg width="1"><path d="M0"></path></svg></p>'), 'x\n\n<svg width="1"><path d="M0"></path></svg>\n');
  assert.equal(htmlToMarkdown("<p>x</p><p></p><p><br></p><p><strong></strong></p>"), "x\n");
  assert.equal(htmlToMarkdown('<p><a href="https://a.example" id="q">l</a></p>'), "[l](https://a.example)\n");
  // In code the tag would be words, and one with a look of its own keeps its words.
  assert.equal(htmlToMarkdown('<p><code><a id="q">f()</a></code></p>'), "`f()`\n");
  assert.equal(htmlToMarkdown('<p><a id="q" class="button">Go</a></p>'), '<a id="q" class="button">Go</a>\n');
});

test("a block the save writes a little differently each time still keeps its source", () => {
  const blocks = ["* x: \\<Colour\\>\n* y: \\<Colour\\>", "* a\n  - b\n\n    > q\n* c", 'It says "<n> items"\nneed you.'];
  const src = `The word WORDA.\n\n${blocks.join("\n\nBetween.\n\n")}\n`;
  for (const form of blocks.map((block) => htmlToMarkdown(renderMarkdown(block).html))) assert.notEqual(htmlToMarkdown(renderMarkdown(form).html), form, "the save writes it another way the second time");
  assert.equal(spliceMarkdown(src, renderMarkdown(src).html.replace("WORDA", "WORDB")).markdown, src.replace("WORDA", "WORDB"));
});

test("thousands of folds, named places and closing tags are looked for once each", () => {
  for (const html of [(i) => `<details>\n<summary>S${i}</summary>\n\nInside ${i}.\n\n</details>`, (i) => `<a name="a${i}"></a>`, () => "</div>", (i) => `<t-${i}>\n\np${i}\n\n</t-${i}>`]) {
    const src = `The word WORDA.\n\n${Array.from({ length: 3000 }, (_, i) => html(i)).join("\n\n")}\n`;
    const edited = renderMarkdown(src).html.replace("WORDA", "WORDB");
    const started = performance.now();
    assert.equal(spliceMarkdown(src, edited).markdown, src.replace("WORDA", "WORDB"));
    assert.ok(performance.now() - started < 5_000 * SLACK);
  }
});
