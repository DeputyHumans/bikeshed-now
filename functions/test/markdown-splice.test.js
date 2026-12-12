// SPDX-License-Identifier: Apache-2.0
// A save spliced into the Markdown source keeps the bytes of every block the editor did not change (SPEC §11).

const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync, readdirSync } = require("node:fs");
const { join } = require("node:path");

const { renderMarkdown } = require("../lib/lib/markdown/render.js");
const { htmlToMarkdown } = require("../lib/lib/markdown/serialize.js");
const { splitFrontMatter } = require("../lib/lib/markdown/frontmatter.js");
const { spliceMarkdown, SPLICE_MAX_CHARS, clearSpliceAnalyses } = require("../lib/lib/markdown/splice.js");
const render = require("../lib/lib/markdown/render.js");

const FIXTURES = join(__dirname, "fixtures", "markdown");
const fixture = (name) => readFileSync(join(FIXTURES, name), "utf8");
const SAMPLE = join(__dirname, "..", "..", "content", "markdown-reference", "bundle", "index.md");

const allSources = () => [
  ...readdirSync(FIXTURES)
    .filter((f) => f.endsWith(".md"))
    .map((name) => [name, fixture(name)]),
  ["hand-authored.md, crlf", fixture("hand-authored.md").replace(/\n/g, "\r\n")],
  ["content/markdown-reference", readFileSync(SAMPLE, "utf8")],
];

const lines = (s) => s.split(/\r\n|\n/);

/** The editor's HTML with one unique word replaced. */
function edit(html, from, to) {
  assert.equal(html.split(from).length, 2, `${from} must occur exactly once in the page`);
  return html.replace(from, to);
}

/** What a Markdown file means, as the product reads it back. */
const meaning = (md) => htmlToMarkdown(renderMarkdown(md).html);

const HAND = () => fixture("hand-authored.md");
const PARA_WORDA = [
  "The second paragraph wraps as well, and it carries the word",
  "the tests change: WORDA sits alone on this middle line, so",
  "an edit to it should rewrite this paragraph and nothing else.",
].join("\n");
const PARA_DELETE = "A short paragraph that the delete test removes: DELETEME,\nwrapped over two lines.";
const STAR_LIST = "* A star bullet\n* Another star bullet\n* A third, which the list test edits: LISTWORD";
const FIRST_PARA_END = "and it links to the [project page][ref] the way people do.";

test("the limit is a million characters", () => {
  assert.equal(SPLICE_MAX_CHARS, 1_000_000);
});

test("a base between half a million and a million characters still splices", () => {
  const big = "---\ntitle: x\n---\n" + `${"long ".repeat(2_000).trim()}\n\n`.repeat(61) + "para\n";
  assert.ok(big.length > 600_000 && big.length < 1_000_000);
  const html = renderMarkdown(big).html.replace("<p>para</p>", "<p>para edited</p>");
  assert.deepEqual(spliceMarkdown(big, html), { markdown: big.replace(/para\n$/, "para edited\n"), spliced: true });
});

test("a base's analysis is kept by its name, and used only for the same body", (t) => {
  clearSpliceAnalyses();
  const src = HAND();
  const html = edit(renderMarkdown(src).html, "WORDA", "WORDB");
  const parsed = [];
  const parse = render.parseMarkdown;
  t.mock.method(render, "parseMarkdown", (text, env) => (parsed.push(text), parse(text, env)));
  const uncached = spliceMarkdown(src, html);
  const parses = parsed.length;
  assert.ok(parsed.includes(splitFrontMatter(src).body), "an uncached splice parses its base");

  parsed.length = 0;
  assert.deepEqual(spliceMarkdown(src, html, { cacheKey: "d@v1/index.md" }), uncached);
  assert.equal(parsed.length, parses, "the first save under a name works the base out");
  parsed.length = 0;
  const further = edit(renderMarkdown(src).html, "LISTWORD", "LISTEDIT");
  assert.deepEqual(spliceMarkdown(src, further, { cacheKey: "d@v1/index.md" }), spliceMarkdown(src, further));
  parsed.length = 0;
  spliceMarkdown(src, further, { cacheKey: "d@v1/index.md" });
  assert.ok(!parsed.includes(splitFrontMatter(src).body), "a later save under the same name does not parse the base again");

  // The same name with another body is worked out afresh, never answered from the other's analysis.
  const other = src.replace("WORDA", "WORDC");
  const otherHtml = edit(renderMarkdown(other).html, "LISTWORD", "LISTEDIT");
  assert.deepEqual(spliceMarkdown(other, otherHtml, { cacheKey: "d@v1/index.md" }), spliceMarkdown(other, otherHtml));
  // An untouched page under a kept name is still the base, byte for byte.
  assert.deepEqual(spliceMarkdown(src, renderMarkdown(src).html, { cacheKey: "d@v1/index.md" }), { markdown: src, spliced: true });
});

test("every source splices the same with its analysis kept as without", () => {
  clearSpliceAnalyses();
  for (const [name, src] of allSources()) {
    const html = renderMarkdown(src).html.replace(/(<p>)(\w+)/, "$1Edited $2");
    const key = `k@v1/${name}`;
    const plain = spliceMarkdown(src, html);
    assert.deepEqual(spliceMarkdown(src, html, { cacheKey: key }), plain, name);
    assert.deepEqual(spliceMarkdown(src, html, { cacheKey: key }), plain, `${name}, from the cache`);
  }
});

test("an untouched page returns the base byte for byte", () => {
  for (const [name, src] of allSources()) {
    const r = spliceMarkdown(src, renderMarkdown(src).html);
    assert.equal(r.markdown, src, name);
    assert.equal(r.spliced, true, name);
  }
});

test("a one-word edit changes only its own block", () => {
  const src = HAND();
  assert.equal(src.split("WORDA").length, 2, "the fixture holds WORDA exactly once");
  const r = spliceMarkdown(src, edit(renderMarkdown(src).html, "WORDA", "WORDB"));
  assert.equal(r.spliced, true);
  const out = r.markdown;
  const a = lines(src);
  const b = lines(out);
  let prefixLen = 0;
  while (prefixLen < a.length && prefixLen < b.length && a[prefixLen] === b[prefixLen]) prefixLen++;
  let suffixLen = 0;
  while (
    suffixLen < a.length - prefixLen &&
    suffixLen < b.length - prefixLen &&
    a[a.length - 1 - suffixLen] === b[b.length - 1 - suffixLen]
  ) suffixLen++;
  // WORDA sits in a paragraph wrapped over 3 lines; only those may differ.
  assert.ok(prefixLen + suffixLen >= a.length - 3, `${prefixLen} + ${suffixLen} < ${a.length} - 3:\n${out}`);
  // And what replaced them is that paragraph, re-serialised onto one line.
  assert.deepEqual(b.slice(prefixLen, b.length - suffixLen), [
    "The second paragraph wraps as well, and it carries the word the tests change: WORDB sits alone on this middle line, so an edit to it should rewrite this paragraph and nothing else.",
  ]);
  assert.ok(out.startsWith(splitFrontMatter(src).prefix));
});

test("crlf and final newline survive", () => {
  const src = HAND().replace(/\n/g, "\r\n");
  const r = spliceMarkdown(src, edit(renderMarkdown(src).html, "WORDA", "WORDB"));
  const out = r.markdown;
  assert.equal(r.spliced, true);
  assert.match(out, /WORDB/);
  assert.doesNotMatch(out.replace(/\r\n/g, ""), /\n/);
  assert.ok(out.endsWith("\r\n"));
  assert.ok(out.startsWith(splitFrontMatter(src).prefix));
});

test("insert and delete keep other blocks verbatim", () => {
  const src = HAND();
  const html = renderMarkdown(src).html;

  // A paragraph typed after the first one: everything else is byte for byte the base.
  const inserted = spliceMarkdown(src, edit(html, "the way people do.</p>", "the way people do.</p>\n<p>New para.</p>"));
  assert.equal(inserted.spliced, true);
  assert.equal(inserted.markdown, src.replace(`${FIRST_PARA_END}\n\n`, `${FIRST_PARA_END}\n\nNew para.\n\n`));

  // A paragraph removed: it and one of its blank lines go, nothing else moves.
  const para = /<p>A short paragraph that the delete test removes: DELETEME,\nwrapped over two lines\.<\/p>\n/;
  assert.match(html, para);
  const deleted = spliceMarkdown(src, html.replace(para, ""));
  assert.equal(deleted.spliced, true);
  assert.equal(deleted.markdown, src.replace(`${PARA_DELETE}\n\n`, ""));
});

test("a reference-style link in an untouched paragraph stays reference-style", () => {
  const src = HAND();
  const html = edit(renderMarkdown(src).html, "WORDA", "WORDB");
  // Today's whole-file save writes every link inline, so this test means something.
  assert.doesNotMatch(htmlToMarkdown(html), /\]\[ref\]/);
  const out = spliceMarkdown(src, html).markdown;
  assert.match(out, /\[project page\]\[ref\]/);
  assert.match(out, /^\[ref\]: https:\/\/example\.org\/project$/m);
  assert.doesNotMatch(out, /\]\(https:\/\/example\.org\/project\)/);
});

test("editing one item of a * list changes only that list", () => {
  const src = HAND();
  assert.ok(src.includes(STAR_LIST));
  const r = spliceMarkdown(src, edit(renderMarkdown(src).html, "LISTWORD", "LISTEDIT"));
  assert.equal(r.spliced, true);
  // The list is one top-level block, so it is re-serialised whole, with `-` bullets;
  // every other byte of the file is the base's.
  const dashes = "- A star bullet\n- Another star bullet\n- A third, which the list test edits: LISTEDIT";
  assert.equal(r.markdown, src.replace(STAR_LIST, dashes));
});

test("the same page saved twice gives the same markdown, and re-splicing a draft changes nothing", () => {
  const src = HAND();
  const html = edit(renderMarkdown(src).html, "WORDA", "WORDB");
  const first = spliceMarkdown(src, html);
  const second = spliceMarkdown(src, html);
  assert.deepEqual(second, first);
  assert.equal(first.spliced, true);
  // The draft, rendered and saved again with nothing changed, is the draft.
  const again = spliceMarkdown(first.markdown, renderMarkdown(first.markdown).html);
  assert.deepEqual(again, { markdown: first.markdown, spliced: true });
  // And a further edit on the draft keeps the draft's other blocks too.
  const further = spliceMarkdown(first.markdown, edit(renderMarkdown(first.markdown).html, "LISTWORD", "LISTEDIT"));
  assert.equal(further.spliced, true);
  assert.ok(further.markdown.includes("WORDB sits alone"));
  assert.ok(further.markdown.includes(PARA_DELETE));
});

test("front matter only, or empty, plus a typed paragraph", () => {
  const cases = [
    ["---\ntitle: x\n---\n", "---\ntitle: x\n---\nTyped here.\n"],
    ["---\ntitle: x\n---\n\n", "---\ntitle: x\n---\n\nTyped here.\n"],
    // Closed at the very end of the file: the paragraph still goes below the fence.
    ["---\ntitle: x\n---", "---\ntitle: x\n---\nTyped here.\n"],
    ["", "Typed here.\n"],
  ];
  for (const [base, expected] of cases) {
    const html = renderMarkdown(base).html;
    assert.ok(html.includes("<main>\n"));
    const r = spliceMarkdown(base, html.replace("<main>\n", "<main>\n<p>Typed here.</p>\n"));
    assert.deepEqual(r, { markdown: expected, spliced: true }, JSON.stringify(base));
    assert.equal(splitFrontMatter(r.markdown).prefix, splitFrontMatter(base).prefix + (base.endsWith("---") ? "\n" : ""));
  }
});

test("a failed check or an oversize base falls back with the front matter kept", () => {
  const big = "---\ntitle: x\n---\n" + "para\n\n".repeat(200_001);
  const r = spliceMarkdown(big, renderMarkdown("# changed\n").html);
  assert.equal(r.spliced, false);
  assert.equal(r.reason, "fallback-oversize");
  assert.ok(r.markdown.startsWith("---\ntitle: x\n---\n"));
  assert.equal(r.markdown, "---\ntitle: x\n---\n# changed\n");

  // A splice the check refuses: the code block, kept as written, would read as part of the list.
  const base = "---\ntitle: x\n---\n- item\n\nPara\n\n    code\n";
  const html = renderMarkdown(base).html.replace("<p>Para</p>\n", "");
  const refused = spliceMarkdown(base, html);
  assert.deepEqual(refused, { markdown: "---\ntitle: x\n---\n" + htmlToMarkdown(html), spliced: false, reason: "fallback-refused" });
});

test("a fallback keeps a crlf file crlf", () => {
  const noLoneLf = (s) => assert.doesNotMatch(s.replace(/\r\n/g, ""), /\n/, JSON.stringify(s.slice(0, 80)));

  // The check refuses the splice.
  const base = "---\r\ntitle: x\r\n---\r\n- item\r\n\r\nPara\r\n\r\n    code\r\n";
  const html = renderMarkdown(base).html.replace("<p>Para</p>\n", "");
  const refused = spliceMarkdown(base, html);
  assert.deepEqual(refused, {
    markdown: "---\r\ntitle: x\r\n---\r\n- item\r\n\r\n```\r\ncode\r\n```\r\n",
    spliced: false,
    reason: "fallback-refused",
  });
  noLoneLf(refused.markdown);
  assert.equal(meaning(refused.markdown), meaning("---\ntitle: x\n---\n" + htmlToMarkdown(html)));

  // The base is over the limit.
  const big = "---\r\ntitle: x\r\n---\r\n" + "para\r\n\r\n".repeat(125_001);
  const oversize = spliceMarkdown(big, renderMarkdown("# changed\n\nText.\n").html);
  assert.deepEqual(oversize, { markdown: "---\r\ntitle: x\r\n---\r\n# changed\r\n\r\nText.\r\n", spliced: false, reason: "fallback-oversize" });
  noLoneLf(oversize.markdown);
});

test("an edit over the limit falls back with the front matter kept", () => {
  // A small base and a pasted edit of more than a million characters: aligning
  // it would cost several times the whole-file save, so it is that save.
  const base = "---\ntitle: x\n---\nShort.\n";
  const words = "word ".repeat(200_001).trim();
  const html = edit(renderMarkdown(base).html, "<p>Short.</p>", `<p>Short.</p>\n<p>${words}</p>`);
  const whole = htmlToMarkdown(html);
  assert.ok(whole.length > SPLICE_MAX_CHARS);
  assert.deepEqual(spliceMarkdown(base, html), { markdown: "---\ntitle: x\n---\n" + whole, spliced: false, reason: "fallback-oversize" });
});

test("a splice that would change the meaning is refused", () => {
  // Deleting the paragraph leaves the list and the indented code block both
  // unchanged, so both keep their source lines, but "    code" after a list
  // item is a second paragraph of that item, not code.
  const base = "- item\n\nPara\n\n    code\n";
  const html = renderMarkdown(base).html.replace("<p>Para</p>\n", "");
  const whole = htmlToMarkdown(html);
  assert.equal(whole, "- item\n\n```\ncode\n```\n");
  const r = spliceMarkdown(base, html);
  assert.deepEqual(r, { markdown: whole, spliced: false, reason: "fallback-refused" });
  assert.equal(meaning(r.markdown), meaning(whole));
});

test("a definition beside an insertion stays a definition", () => {
  // A definition at the very top, then a paragraph typed above the first block:
  // without a blank line between them, `"Quoted"` would become the definition's title.
  const top = "[r]: https://example.com/\nSee [a][r].\n";
  const topHtml = edit(renderMarkdown(top).html, "<p>See", '<p>"Quoted"</p>\n<p>See');
  assert.deepEqual(spliceMarkdown(top, topHtml), {
    markdown: '[r]: https://example.com/\n\n"Quoted"\n\nSee [a][r].\n',
    spliced: true,
  });

  // A definition straight after the last block, then a paragraph typed at the end:
  // without a blank line before it, the definition would continue that paragraph.
  const end = "See [a][r].\n\n# Heading\n[r]: https://example.com/\n";
  const endHtml = edit(renderMarkdown(end).html, "</h1>", "</h1>\n<p>After.</p>");
  assert.deepEqual(spliceMarkdown(end, endHtml), {
    markdown: "See [a][r].\n\n# Heading\n\nAfter.\n\n[r]: https://example.com/\n",
    spliced: true,
  });
});

// 5,001 blocks on each side: 25,010,001 pairs, past the cap if all of them had to be aligned.
const LONG = "---\ntitle: x\n---\n" + Array.from({ length: 5001 }, (_, i) => `p${i}`).join("\n\n") + "\n";

test("a long document with a one-word edit still splices", () => {
  // The identical blocks before and after the edit are matched first; only the
  // one differing block is left to align, far under the cap.
  const html = edit(renderMarkdown(LONG).html, "<p>p2500</p>", "<p>p2500 edited</p>");
  assert.deepEqual(spliceMarkdown(LONG, html), {
    markdown: LONG.replace("\n\np2500\n\n", "\n\np2500 edited\n\n"),
    spliced: true,
  });
});

test("too many differing blocks to align falls back", () => {
  // Editing the first and the last block leaves every block between them to align.
  let html = edit(renderMarkdown(LONG).html, "<p>p0</p>", "<p>p0 edited</p>");
  html = edit(html, "<p>p5000</p>", "<p>p5000 edited</p>");
  assert.deepEqual(spliceMarkdown(LONG, html), { markdown: "---\ntitle: x\n---\n" + htmlToMarkdown(html), spliced: false, reason: "fallback-block-pairs" });
});

test("a block inserted beside a definition in the middle of a file keeps it there", () => {
  const src = fixture("mid-definitions.md");
  const html = edit(renderMarkdown(src).html, "and wraps over two lines.</p>", "and wraps over two lines.</p>\n<p>Inserted.</p>");
  const r = spliceMarkdown(src, html);
  assert.equal(r.spliced, true);
  assert.equal(r.markdown, src.replace("\n\n[spec]:", "\n\nInserted.\n\n[spec]:"));
});

test("deleting the paragraph before a definition keeps the definition", () => {
  const src = fixture("mid-definitions.md");
  const para = /<p>The second paragraph cites <a href="https:\/\/example\.com\/guide" title="The guide">the guide<\/a>,\nalso wrapped: DELETEPARA sits in it\.<\/p>\n/;
  const html = renderMarkdown(src).html;
  assert.match(html, para);
  const r = spliceMarkdown(src, html.replace(para, ""));
  assert.equal(r.spliced, true);
  assert.equal(r.markdown, src.replace("The second paragraph cites [the guide][guide],\nalso wrapped: DELETEPARA sits in it.\n\n", ""));
  // The last paragraph still links through it.
  assert.match(renderMarkdown(r.markdown).html, /<a href="https:\/\/example\.com\/guide" title="The guide">the guide<\/a>\nonce more/);
});

test("deleting the first block keeps the definition after it", () => {
  const src = "Intro cites [x][x]\nand wraps.\n\n[x]: https://example.com/x\n\nLater cites [x][x].\n";
  const html = renderMarkdown(src).html.replace(/<p>Intro[\s\S]*?<\/p>\n/, "");
  assert.deepEqual(spliceMarkdown(src, html), { markdown: "[x]: https://example.com/x\n\nLater cites [x][x].\n", spliced: true });
});

test("deleting the last block keeps the definitions at the foot of the file", () => {
  const src = HAND();
  const footnote = /<p>\[\^1\]: The source, as a footnote definition\.<\/p>\n/;
  const html = renderMarkdown(src).html;
  assert.match(html, footnote);
  const r = spliceMarkdown(src, html.replace(footnote, ""));
  assert.equal(r.spliced, true);
  assert.equal(r.markdown, src.replace("[^1]: The source, as a footnote definition.\n\n", ""));
  assert.match(r.markdown, /\[project page\]\[ref\]/);
  assert.match(r.markdown, /^\[ref\]: https:\/\/example\.org\/project$/m);
});

test("a splice means what today's save means", () => {
  for (const [name, src] of allSources()) {
    const html = renderMarkdown(src).html.replace(/(<p>)(\w+)/, "$1Edited $2");
    assert.notEqual(html, renderMarkdown(src).html, name);
    const r = spliceMarkdown(src, html);
    assert.equal(meaning(r.markdown), meaning(htmlToMarkdown(html)), name);
    assert.match(r.markdown, /Edited /, name);
    assert.ok(r.markdown.startsWith(splitFrontMatter(src).prefix), name);
  }
});

// --- A page an earlier renderer drew ------------------------------------------------------------

const before = require("./fixtures/drawn-before.json");
const OLD = { rendererVersion: before.rendererVersion };
/** The page the old renderer made of a source, as a browser opens it for editing. */
const drawn = (name) => ({ source: before.pages[name].source, html: before.pages[name].html.replace("{theme}", () => `<style id="bshd-md-theme">\n${before.theme}\n</style>`) });
const save = (source, html, opts = OLD) => require("../lib/lib/markdown/splice.js").spliceMarkdown(source, html, opts);

for (const name of Object.keys(before.pages)) {
  test(`${name}: a page drawn before front matter was hidden, saved untouched, is its source byte for byte`, () => {
    const { source, html } = drawn(name);
    assert.deepEqual(save(source, html), { markdown: source, spliced: true });
  });

  test(`${name}: one word edited elsewhere on such a page changes that word's line and no other`, () => {
    const { source, html } = drawn(name);
    const edited = html.replace("Some words here.", "Other words here.");
    assert.notEqual(edited, html);
    assert.equal(save(source, edited).markdown, source.replace("Some words here.", "Other words here."));
  });
}

test("the old renderer's reading is the old renderer's, on every page it drew here", () => {
  const { renderMarkdownBody } = require("../lib/lib/markdown/render.js");
  for (const { source, html } of Object.values(before.pages)) {
    assert.equal(renderMarkdownBody(source, {}, "before").trimEnd(), html.slice(html.indexOf("<main>\n") + 7, html.lastIndexOf("\n</main>")));
  }
});

/** The page as a live log hands it to the next editor: the old body under today's head (app/src/crdt/sync.ts). */
const reopened = (source, html) => require("../lib/lib/markdown/render.js").renderMarkdown(source, { title: "Plan" }).html.replace(/<body>[\s\S]*<\/body>/, () => /<body>[\s\S]*<\/body>/.exec(html)[0]);
/** The ways the one old body reaches a save: its own page, under today's head, and posted with no page around it. */
const ways = (source, html) => ({
  "its own page": html,
  "today's head": reopened(source, html),
  "no head": /<main>[\s\S]*<\/main>/.exec(html)[0],
  "no wrapper": /<main>([\s\S]*)<\/main>/.exec(html)[1],
});

for (const name of Object.keys(before.pages)) {
  test(`${name}: the old body is read as the old renderer's whatever page it stands in`, () => {
    const { source, html } = drawn(name);
    for (const [way, page] of Object.entries(ways(source, html))) {
      assert.equal(save(source, page).markdown, source, way);
      assert.equal(save(source, page.replace("Some words here.", "Other words here.")).markdown, source.replace("Some words here.", "Other words here."), way);
    }
  });
}

test("what both drawings show says nothing, however often the page holds it", () => {
  // A browser writes a quote mark in text as it is, so a code sample reads as markup in the page's bytes.
  const { source, html } = drawn("markup-of-ours");
  const served = html.replace(/>[^<]+/g, (text) => text.replace(/&quot;/g, '"'));
  assert.ok(served.split('class="markdown-alert-title"').length > 8);
  for (const [way, page] of Object.entries(ways(source, served))) {
    assert.equal(save(source, page).markdown, source, way);
    assert.equal(save(source, page.replace("Mind the gap.", "Mind the step.")).markdown, source.replace("Mind the gap.", "Mind the step."), way);
  }
});

test("an old page's own stylesheet settles what it is, whatever its body was left with", () => {
  const { renderMarkdown, renderMarkdownBody } = require("../lib/lib/markdown/render.js");
  const source = "A claim[^1].\n\n[^1]: Source.\n\nSome words here.\n";
  const body = renderMarkdownBody(source, {}, "before");
  assert.match(body, /<a href="Source\.">\^1<\/a>/);
  // The link deleted and its label typed instead: what the page shows is today's drawing, and the note is nowhere on it.
  const edited = renderMarkdown(source, { title: "x" }).html
    .replace(/<style id="bshd-md-theme">[\s\S]*?<\/style>/, () => `<style id="bshd-md-theme">\n${before.theme}\n</style>`)
    .replace(/<main>[\s\S]*<\/main>/, () => `<main>${body.replace(/<a [^>]*>\^1<\/a>/, "[^1]")}</main>`);
  const { markdown } = save(source, edited);
  assert.equal(markdown, source);
});

test("a base both renderers draw alike is saved the same whichever of them drew the page", () => {
  const { renderMarkdown, renderMarkdownBody } = require("../lib/lib/markdown/render.js");
  const source = "# Plan\n\nSome `[^1]` words here[^un].\n\n* One\n* Two\n\n> [!NOTE] literal words\n\n[^un]: Never a link to be.\n\n[ref]: https://example.com/ref\n\nA [link][ref].\n";
  assert.equal(renderMarkdownBody(source, {}, "before"), renderMarkdownBody(source, {}, "now"));
  const page = renderMarkdown(source, { title: "Plan" }).html;
  const edits = [(h) => h, (h) => h.replace("words here", "words there"), (h) => h.replace("</main>", "<p>[^9]: Source.</p><p>See[^9].</p><blockquote><p>[!TIP] typed</p></blockquote></main>"), (h) => h.replace("[^un]: Never", "[^un]: Not")];
  for (const change of edits) {
    const want = save(source, change(page), { rendererVersion: "markdown-it@14.3.3+bikeshed-2" }).markdown;
    for (const [way, shown] of Object.entries(ways(source, change(page.replace(/<style id="bshd-md-theme">[\s\S]*?<\/style>/, () => `<style id="bshd-md-theme">\n${before.theme}\n</style>`))))) {
      assert.equal(save(source, shown).markdown, want, way);
    }
  }
});

test("words typed as the front matter was drawn stay, on a draft today's renderer drew", () => {
  const { renderMarkdown } = require("../lib/lib/markdown/render.js");
  const source = "---\ntitle: Plan\n---\n\nFirst.\n\nSome words here.\n";
  const draft = renderMarkdown(source, { title: "Plan" }).html;
  for (const at of ["First.", "Some words here."]) {
    assert.equal(save(source, draft.replace(`<p>${at}`, `<hr><h2>title: Plan</h2><p>${at}`)).markdown, source.replace(at, `---\n\n## title: Plan\n\n${at}`), at);
  }
});

test("a footnote renamed or a note deleted on today's draft over an old version stays so", () => {
  const { renderMarkdown } = require("../lib/lib/markdown/render.js");
  const source = "A claim[^n_a].\n\n[^n_a]: Source.\n\nSome words here.\n";
  const draft = renderMarkdown(source, { title: "Plan" }).html;
  assert.equal(save(source, draft).markdown, source);
  assert.equal(save(source, draft.replace(/\[\^n_a\]/g, "[^one]")).markdown, source.replace(/\[\^n_a\]/g, "[^one]"));
  assert.equal(save(source, draft.replace("<p>[^n_a]: Source.</p>", "")).markdown, "A claim[^n_a].\n\nSome words here.\n");
  // With neither left, nothing on the page says who drew it, and the old page's reading keeps what that page could not show.
  assert.match(save(source, draft.replace("<p>[^n_a]: Source.</p>", "").replace("[^n_a]", "")).markdown, /^\[\^n_a\]: Source\.$/m);
});

test("a note typed for a footnote the old page shows as a link takes the place of the one it never showed", () => {
  const { source, html } = drawn("everything");
  for (const [way, page] of Object.entries(ways(source, html.replace("</main>", "<p>[^1]: Mine.</p></main>")))) {
    assert.equal(save(source, page).markdown, source.replace("[^1]: Source.\n", "[^1]: Mine.\n\n"), way);
  }
  const ours = drawn("markup-of-ours");
  const { markdown } = save(ours.source, ours.html.replace("</main>", "<p>[^n_a]: Mine.</p></main>"));
  assert.match(markdown, /^\[\^n_a\]: Mine\.$/m);
  assert.doesNotMatch(markdown, /\]: Source\./);
  // One the old page did show, because it was no definition, is the base's own.
  const bare = drawn("notes-shown-bare");
  assert.match(save(bare.source, bare.html.replace("A claim.", "One claim.")).markdown, /^\[\^2\]: A whole sentence\.$/m);
});

/** An old page a person went on with, saved over as many sessions as there are `changes`: each edits the body the live log kept. */
function sessions(source, changes) {
  const { renderMarkdownBody } = require("../lib/lib/markdown/render.js");
  let html = drawn("yaml").html.replace(/<main>[\s\S]*<\/main>/, () => `<main>\n${renderMarkdownBody(source, {}, "before")}</main>`);
  return changes.map((change, i) => {
    html = change(html);
    return save(source, i === 0 ? html : reopened(source, html)).markdown;
  });
}

test("a footnote typed again on an old page counts once, so the next sessions keep the front matter out of the page and the reference a reference", () => {
  const same = (h) => h;
  const foot = (...notes) => (h) => h.replace("</main>", () => `${notes.map((n) => `<p>${n}</p>`).join("")}</main>`);
  for (const front of ["---\ntitle: Plan\n---\n\n", '+++\ntitle = "T"\n+++\n\n', "---\n---\n\n", ""]) {
    const source = `${front}Claim.[^1]\n\n[^1]: https://a.b/c\n\nSome words.\n`;
    const foots = {
      "the same note": [foot("[^1]: https://a.b/c"), `${front}Claim.[^1]\n\nSome words.\n\n[^1]: https://a.b/c\n`],
      "other words, and one more reference": [(h) => foot("[^1]: Mine.")(h.replace("Some words", "Some[^1] words")), `${front}Claim.[^1]\n\nSome[^1] words.\n\n[^1]: Mine.\n`],
      "the same note, and one more reference": [(h) => foot("[^1]: https://a.b/c")(h.replace("Some words", "Some[^1] words")), `${front}Claim.[^1]\n\nSome[^1] words.\n\n[^1]: https://a.b/c\n`],
    };
    for (const [what, [change, want]] of Object.entries(foots)) {
      const saved = sessions(source, [change, same, (h) => h.replace("words.", "lines.")]);
      assert.deepEqual(saved.map((m) => m.trimEnd()), [want, want, want.replace("words.", "lines.")].map((m) => m.trimEnd()), JSON.stringify([front, what]));
    }
  }
  // Two in a row were drawn as one link, by the first one's label to the second's note.
  const pair = "---\ntitle: Plan\n---\n\nClaim.[^1][^2]\n\n[^1]: One.\n[^2]: Two.\n\nSome words.\n";
  for (const markdown of sessions(pair, [foot("[^1]: One.", "[^2]: Two."), same, same])) {
    assert.equal(markdown, "---\ntitle: Plan\n---\n\nClaim.[^1][^2]\n\nSome words.\n\n[^1]: One.\n\n[^2]: Two.\n");
  }
});

test("a page that shows the front matter's drawing is the old one, whatever else was typed on it", () => {
  const { renderMarkdown } = require("../lib/lib/markdown/render.js");
  const source = "---\ntitle: Plan\n---\n\nClaim.[^1]\n\n[^1]: Source.\n\nSome words here.\n";
  // The link deleted, its label and its note typed: but for the front matter, what is left is today's drawing.
  const typed = (h) => h.replace(/<a [^>]*>\^1<\/a>/, "[^1]").replace("</main>", "<p>[^1]: Source.</p></main>");
  for (const markdown of sessions(source, [typed, (h) => h, (h) => h])) {
    assert.equal(markdown, "---\ntitle: Plan\n---\n\nClaim.[^1]\n\nSome words here.\n\n[^1]: Source.\n");
  }
  // The body's own copy of those blocks is in today's drawing too, and rules at the top are anybody's.
  const twice = source.replace("Claim", "---\n\n## title: Plan\n\nClaim");
  const now = renderMarkdown(twice, { title: "Plan" }).html;
  assert.equal(save(twice, now.replace("<p>[^1]: Source.</p>", "")).markdown, twice.replace("\n[^1]: Source.\n", ""));
  const empty = "---\n---\n\nClaim.[^1]\n\n[^1]: Source.\n\nSome words here.\n";
  const ruled = renderMarkdown(empty, { title: "Plan" }).html.replace("<p>Claim", "<hr><hr><p>Claim");
  assert.equal(save(empty, ruled).markdown, empty.replace("Claim", "---\n\n---\n\nClaim"));
});

test("an empty front matter's rules are the page's own anywhere but at the top", () => {
  const { renderMarkdown } = require("../lib/lib/markdown/render.js");
  const source = "---\n---\n\nA claim.\n\n---\n\n---\n\nSome words here.\n";
  const draft = renderMarkdown(source, { title: "Plan" }).html;
  assert.equal(save(source, draft.replace("A claim", "One claim")).markdown, source.replace("A claim", "One claim"));
});

test("an old page with an alert written as HTML is its source, even where the serializer's words for the rest mean something else", () => {
  const { renderMarkdownBody } = require("../lib/lib/markdown/render.js");
  const alert = '<blockquote class="markdown-alert markdown-alert-tip">\n<p class="markdown-alert-title">Tip</p>\n<p>Pasted</p>\n</blockquote>';
  for (const html of ["<em>a</em><em>b</em>", '<a href="x y">q</a>']) {
    const source = `Claim.[^1]\n\n[^1]: Source.\n\n${alert}\n\n${html}\n`;
    const page = `<main>${renderMarkdownBody(source, {}, "before")}</main>`;
    for (const shown of [page, reopened(source, `<body>${page}</body>`)]) assert.deepEqual(save(source, shown), { markdown: source, spliced: true });
  }
});

test("three references in a row straight under a closing +++ stay references when their paragraph is edited", () => {
  const { renderMarkdownBody } = require("../lib/lib/markdown/render.js");
  for (const words of ["Run [^a][^b][^1] on.", "[^a][^b][^1] on."]) {
    const source = `+++\ntitle = "T"\n+++\n${words}\n\n[^1]: Source.\n\nSome words.\n`;
    const page = `<main>\n${renderMarkdownBody(source, {}, "before")}</main>`;
    assert.equal(save(source, page).markdown, source);
    const edited = save(source, page.replace(" on.", " off.")).markdown;
    // The label before a reference is written so that it stays text, as it was.
    assert.equal(edited, source.replace(" on.", " off.").replace("[^a]", "\\[^a\\]"));
  }
});

test("a definition straight under a closing +++ was the page's text, and is left out with the front matter", () => {
  const { renderMarkdown, renderMarkdownBody } = require("../lib/lib/markdown/render.js");
  for (const source of [
    '+++\ntitle = "T"\n\n[owner]\nname = "x_y"\n+++\n[^1]: Source.\n[^n_a]: https://example.com/a_b\n\nA claim[^1]. Some words here.\n',
    '+++\ntitle = "T"\n+++\n[^1]: Source.\nrun on\n\nA claim[^1]. Some words here.\n',
    '+++\ntitle = "T"\n+++\n[ref]: https://example.com/ref\n\nA [link][ref].\n\nSome words here.\n',
    '+++\ntitle = "T"\n\n[owner]\nname = "x_y"\n+++\nSetext\n------\n\nSome words here.\n',
  ]) {
    const now = renderMarkdown(source, { title: "T" }).html;
    const old = now.replace(/<main>[\s\S]*<\/main>/, () => `<main>\n${renderMarkdownBody(source, {}, "before")}</main>`);
    for (const page of [now, old]) {
      assert.equal(save(source, page).markdown, source);
      assert.equal(save(source, page.replace("Some words here.", "Other words here.")).markdown, source.replace("Some words here.", "Other words here."));
    }
  }
});

test("notes the closing +++ ran on into stay on their own lines, and notes, when the words around them are edited", () => {
  const { renderMarkdownBody } = require("../lib/lib/markdown/render.js");
  for (const [words, want = words] of [["run on\n[^1]: Source."], ["run on\n[^1]: Source.\n[^2]: A whole note."], ["[^1]: Source.\n[^2]: Two words\nrun on", "[^1]: Source.\n[^2]: Two words run on"]]) {
    const source = `+++\ntitle = "T"\n+++\n${words}\n\nA claim[^1]. Some words here.\n`;
    const page = `<main>${renderMarkdownBody(source, {}, "before")}</main>`;
    assert.equal(save(source, page).markdown, source);
    assert.equal(save(source, page.replace("run on", "run off")).markdown, source.replace(words, want).replace("run on", "run off"));
  }
});

test("a definition above an edited paragraph stays above it, unless the new words would join it", () => {
  const { renderMarkdown } = require("../lib/lib/markdown/render.js");
  const source = "A [link][ref].\n\n[ref]: https://example.com/ref\n\nEdit me.\n\n[other]: https://example.com/other\n";
  const html = renderMarkdown(source, { title: "x" }).html;
  assert.deepEqual(save(source, html.replace("Edit me", "Edited"), {}), { markdown: source.replace("Edit me", "Edited"), spliced: true });
  const tight = "# Head\n[ref]: https://example.com/ref\n\nLast [link][ref].\n";
  const broken = save(tight, renderMarkdown(tight, { title: "x" }).html.replace("<h1>Head</h1>", "<p>Head</p>"), {});
  assert.deepEqual(broken, { markdown: "Head\n\n[ref]: https://example.com/ref\n\nLast [link][ref].\n", spliced: true });
});

/** A page's front matter, then an alert of each kind of body and a footnote, as the fixture's "everything" has them. */
const NOTES = [/^> \[!NOTE\]\n> Mind the gap\.$/m, /^A claim\[\^1\] and another\[\^src\]\.$/m, /^> \[!warning\]\n>\n> - One thing\.$/m, /^\[\^1\]: Source\.\n\[\^src\]: https:\/\/example\.com\/a_b$/m];
const DRAWN_YAML = /<section id="preamble">\s*<hr>\s*<\/section>\s*<section id="title[^"]*">\s*<h2>[\s\S]*?<\/h2>\s*<\/section>/;

test("front matter deleted from the old page is gone from the page only, and every alert and footnote stays", () => {
  const { source, html } = drawn("everything");
  const edited = html.replace(DRAWN_YAML, "");
  assert.doesNotMatch(edited, /status: draft/);
  for (const [way, page] of Object.entries(ways(source, edited))) assert.equal(save(source, page).markdown, source, way);
  // And when the body opens with the very words its front matter has, they are the body's.
  const twice = drawn("same-twice");
  const once = twice.html.replace(/<hr>\s*/, "").replace(/<h2>title: Plan<\/h2>/, "");
  assert.equal(once.split("title: Plan").length, 2);
  assert.equal(save(twice.source, once).markdown, twice.source);
});

test("front matter reworded on the old page is kept as it was, with the person's words in the page, and every alert and footnote stays", () => {
  const { source, html } = drawn("everything");
  const edited = html.replace("status: draft", "status: final");
  for (const [way, page] of Object.entries(ways(source, edited))) {
    const { markdown } = save(source, page);
    const { prefix, body } = splitFrontMatter(source);
    assert.equal(markdown, `${prefix}\n---\n\n## title: Plan status: final\n${body}`, way);
    for (const note of NOTES) assert.match(markdown, note, way);
  }
});

test("words typed above the front matter on the old page open the page, the block is not written again, and every alert and footnote stays", () => {
  const { source, html } = drawn("everything");
  const edited = html.replace("<main>", "<main><p>Read me first.</p>");
  for (const [way, page] of Object.entries(ways(source, edited))) {
    const { prefix, body } = splitFrontMatter(source);
    assert.equal(save(source, page).markdown, `${prefix}\nRead me first.\n${body}`, way);
  }
});

test("a paragraph straight under a closing +++ keeps its edit without the block's words, and the block's words stay when they were edited", () => {
  const { source, html } = drawn("toml-tight-notes");
  const { prefix, body } = splitFrontMatter(source);
  const edited = save(source, html.replace("Some words run on.", "Some words go on.")).markdown;
  assert.equal(edited, prefix + body.replace("Some words run on.", "Some words go on."));
  const reworded = save(source, html.replace("title = &quot;Plan&quot;", "title = &quot;Better&quot;")).markdown;
  assert.equal(reworded, prefix + body.replace("Some words run on.", '+++ title = "Better" +++ Some words run on.'));
  const deleted = save(source, html.replace(/\+\+\+\ntitle = &quot;Plan&quot;\n\+\+\+\n/, "")).markdown;
  assert.equal(deleted, source);
  for (const out of [edited, reworded, deleted]) {
    assert.match(out, /^> \[!NOTE\]\n> Mind the gap\.$/m);
    assert.match(out, /run on\.\[\^1\]|go on\.\[\^1\]/);
    assert.match(out, /^\[\^1\]: Source\.$/m);
  }
});

test("an alert or a footnote's paragraph edited on the old page stays an alert and a footnote", () => {
  const { source, html } = drawn("everything");
  const one = save(source, html.replace("Mind the gap.", "Mind the step.")).markdown;
  assert.equal(one, source.replace("Mind the gap.", "Mind the step."));
  const two = save(source, html.replace("A claim", "One claim")).markdown;
  assert.equal(two, source.replace("A claim", "One claim"));
  const three = save(source, html.replace("One thing.", "Two things.")).markdown;
  assert.equal(three, source.replace("One thing.", "Two things."));
  // Words that would begin a block at the start of a line go on being words.
  const four = save(source, html.replace("Mind the gap.", "- and + 1.")).markdown;
  assert.equal(four, source.replace("Mind the gap.", "\\- and + 1."));
  // What a footnote's link looks like inside code is the author's code.
  const five = save(source, html.replace("A claim", "A <code>[^1](Source.)</code> claim")).markdown;
  assert.equal(five, source.replace("A claim", "A `[^1](Source.)` claim"));
  // A label typed on the old page is today's reference, and a note typed there today's note.
  const six = save(source, html.replace("A claim", "A claim[^1], a claim[^2]").replace("</main>", "<p>[^2]: Elsewhere.</p></main>")).markdown;
  assert.match(six, /^A claim\[\^1\], a claim\[\^2\]\[\^1\] and another\[\^src\]\.$/m);
  assert.match(six, /^\[\^2\]: Elsewhere\.$/m);
  assert.match(six, /^\[\^1\]: Source\.$/m);
});

test("an old page over the limit keeps its front matter once, its alerts and its footnotes", () => {
  const { source } = drawn("everything");
  const long = source.replace("Some words here.", `Some words here. ${"word ".repeat(210_000)}end.`);
  const { renderMarkdownBody } = require("../lib/lib/markdown/render.js");
  const r = save(long, `<main>${renderMarkdownBody(long, {}, "before")}</main>`.replace("Some words here.", "Other words here."));
  assert.equal(r.reason, "fallback-oversize");
  assert.equal(r.markdown.split("status: draft").length, 2);
  for (const note of NOTES) assert.match(r.markdown, note);
});

test("a page today's renderer drew over an old version is read as today's, footnotes and alerts and all", () => {
  const { renderMarkdown } = require("../lib/lib/markdown/render.js");
  for (const name of Object.keys(before.pages)) {
    const { source } = drawn(name);
    const draft = renderMarkdown(source, { title: "Plan" }).html;
    assert.equal(save(source, draft).markdown, source, name);
    assert.equal(save(source, draft.replace("Some words here.", "Other words here.")).markdown, source.replace("Some words here.", "Other words here."), name);
  }
  // Today's page shows a footnote's text, so it can be edited and deleted there.
  const { source } = drawn("toml-tight-notes");
  const draft = renderMarkdown(source, { title: "Plan" }).html;
  assert.equal(save(source, draft.replace("[^1]: Source.", "[^1]: Origin.")).markdown, source.replace("[^1]: Source.", "[^1]: Origin."));
  assert.equal(save(source, draft.replace("<p>[^1]: Source.</p>", "")).markdown, source.replace("\n[^1]: Source.\n", ""));
  // A version of now is never read the old way, nor one that doesn't say.
  const yaml = drawn("yaml");
  for (const rendererVersion of ["markdown-it@14.3.3+bikeshed-2", "markdown-it@15.0.0+bikeshed-10", undefined, 1]) {
    assert.notEqual(save(yaml.source, yaml.html, { rendererVersion }).markdown, yaml.source);
  }
});

/** Documents that mix what the two renderers draw differently with what only looks like it. The same seed makes the same ones. */
function* mixedDocuments(count, seed) {
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = (from) => from[Math.floor(rnd() * from.length)];
  let n = 0;
  const word = () => `word${++n}x`;
  const type = () => pick(["NOTE", "tip", "Important", "WARNING"]);
  const ref = () => `[${pick(["^1", "^2", "^src", "^n_a", "^un", "^Big"])}]`;
  const note = () => `${ref()}: ${pick(["Source.", "https://a.b/c", "https://example.com/a_b?c=(d)", `A whole ${word()} sentence.`, 'x "Titled"', "`code`"])}`;
  const fronts = ["", "", "---\ntitle: Plan\n---\n\n", '---\ntitle: T\n\nnote: "[!NOTE] [^1] [^n_a]"\n---\n\n', "---\n---\n\n", '+++\ntitle = "T"\n+++\n\n', '+++\ntitle = "T"\n+++\n', '+++\ntitle = "T"\n\n[owner]\nname = "x_y"\n+++\n'];
  const blocks = [
    () => `Plain ${word()} and ${word()}.`,
    () => `Wrapped ${word()}\nover ${word()}.`,
    () => `## ${word()}`,
    () => "---\n\n## title: Plan",
    () => `> [!${type()}]\n> Alert ${word()}${ref()}.`,
    () => `> [!${type()}]\n>\n> * ${word()}`,
    () => `> [!${type()}] literal ${word()}`,
    () => `> \\[!${type()}\\] escaped ${word()}`,
    () => `Claim ${word()}${ref()}${ref()}${ref()}.`,
    () => `Code \`${ref()}\` ${word()}.`,
    () => `A [${word()}]${ref()} full, \\[^1\\] escaped.`,
    () => `| a | b |\n|---|:-:|\n| ${word()} | c${ref()} |`,
    note,
    () => `${note()}\n${note()}`,
    () => `\`\`\`md\n> [!${type()}] ${word()}\n${note()}\n[^1](Source.)\n\`\`\``,
    () => '```html\n<blockquote class="markdown-alert markdown-alert-note"><p class="markdown-alert-title">Note</p></blockquote>\n```',
    () => `<blockquote class="markdown-alert markdown-alert-tip">\n<p class="markdown-alert-title">Tip</p>\n<p>Pasted ${word()}</p>\n</blockquote>`,
  ];
  for (let d = 0; d < count; d++) {
    const front = pick(fronts);
    const parts = Array.from({ length: 2 + Math.floor(rnd() * 7) }, () => pick(blocks)());
    const editable = parts.map((part, i) => [part, i]).filter(([part]) => /word\d+x/.test(part));
    const [part, at] = editable.length > 0 ? pick(editable) : [null, -1];
    yield { front, parts, at, word: part && pick(part.match(/word\d+x/g)) };
  }
}

test("documents that mix every look-alike save untouched as they are, and an edited word changes its own block alone, whoever drew the page", () => {
  const { renderMarkdown, renderMarkdownBody } = require("../lib/lib/markdown/render.js");
  let edits = 0;
  for (const { front, parts, at, word } of mixedDocuments(400, 20261212)) {
    const source = `${front}${parts.join("\n\n")}\n`;
    const now = renderMarkdown(source, { title: "x" }).html;
    const served = (html) => html.replace(/>[^<]+/g, (text) => text.replace(/&quot;/g, '"'));
    for (const body of [now, now.replace(/<main>[\s\S]*<\/main>/, () => `<main>\n${renderMarkdownBody(source, {}, "before")}</main>`)].map(served)) {
      const old = body.replace(/<style id="bshd-md-theme">[\s\S]*?<\/style>/, () => `<style id="bshd-md-theme">\n${before.theme}\n</style>`);
      for (const page of [old, body, /<main>[\s\S]*<\/main>/.exec(body)[0]]) {
        assert.equal(save(source, page).markdown, source);
        if (word === null || page.split(word).length !== 2) continue;
        edits++;
        const { markdown } = save(source, page.replace(word, `${word}Z`));
        const above = front + parts.slice(0, at).map((part) => `${part}\n\n`).join("");
        const below = `${parts.slice(at + 1).map((part) => `\n\n${part}`).join("")}\n`;
        assert.ok(markdown.startsWith(above) && markdown.endsWith(below) && markdown.length > above.length + below.length, JSON.stringify([source, word, markdown]));
        assert.ok(markdown.slice(above.length, markdown.length - below.length).includes(`${word}Z`), JSON.stringify([source, word, markdown]));
      }
    }
  }
  assert.ok(edits > 1500, `${edits} edits`);
});

test("a base read both ways keeps an analysis of each", () => {
  const { renderMarkdown } = require("../lib/lib/markdown/render.js");
  const { source, html } = drawn("alerts-and-yaml");
  const opts = { ...OLD, cacheKey: "d@v1/index.md" };
  const now = renderMarkdown(source, { title: "Plan" }).html;
  for (const page of [html, now, html, now]) {
    assert.equal(save(source, page, opts).markdown, source);
    assert.equal(save(source, page.replace("Some words", "Other words"), opts).markdown, source.replace("Some words", "Other words"));
  }
});
