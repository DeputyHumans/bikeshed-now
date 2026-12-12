// SPDX-License-Identifier: Apache-2.0
// Front matter is read, kept out of the rendering, and the title rule survives it (SPEC §11).

const test = require("node:test");
const assert = require("node:assert/strict");

const { renderMarkdown, titleFromMarkdown, RENDERER_VERSION } = require("../lib/lib/markdown/render.js");
const { splitFrontMatter, frontMatterTitle } = require("../lib/lib/markdown/frontmatter.js");
const { describePage } = require("../lib/lib/describe.js");
const { SLACK } = require("./slack.js");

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

/** A rendered body as its elements, in order. */
const tagsOf = (html) => [...(/<main>([\s\S]*)<\/main>/.exec(html)?.[1] ?? "").matchAll(/<(hr|h1|p)\b/g)].map((m) => m[1]);

test("a document that opens with a rule is not front matter", () => {
  const src = "---\n\n# Quarterly plan\n\nWe ship the thing.\n\n---\n\nRisks are listed here.\n";
  assert.deepEqual(splitFrontMatter(src), { prefix: "", body: src, kind: null });
  const { html, title } = renderMarkdown(src);
  assert.deepEqual(tagsOf(html), ["hr", "h1", "p", "hr", "p"]);
  assert.match(html, /We ship the thing\./);
  assert.equal(title, "Quarterly plan");
});

test("a fenced block that is not YAML or TOML is not front matter", () => {
  for (const src of [
    "---\nJust a sentence between two rules.\n---\n\nBody.\n",
    "---\ntitle: Plan\nWe ship the thing.\n---\n\nBody.\n",
    "+++\n\ntitle = \"T\"\n+++\nBody.\n",
  ]) assert.equal(splitFrontMatter(src).kind, null, JSON.stringify(src));
});

test("front matter of every usual shape still splits", () => {
  const cases = [
    ["---\ntitle: Plan\n---\nBody\n", "yaml"],
    ["---\ntitle: \"Q3: plan\"\ntags:\n  - one\n  - two\nsummary: >-\n  Folded\n  text.\n# a comment\n\nlayout: post\n---\nBody\n", "yaml"],
    ["---\n- a list\n- at the top\n---\nBody\n", "yaml"],
    ["---\n'quoted key': 1\ntítulo: Plan\n---\nBody\n", "yaml"],
    ["+++\ntitle = \"T\"\n\n[params]\nauthor = \"A\"\n[[menu.main]]\nname = 'x'\n+++\nBody\n", "toml"],
    ["---\n---\n# H\n", "yaml"],
  ];
  for (const [src, kind] of cases) {
    const s = splitFrontMatter(src);
    assert.equal(s.kind, kind, JSON.stringify(src));
    assert.equal(s.prefix + s.body, src);
    assert.match(s.body, /^(Body|# H)\n$/);
  }
});

test("a setext title wrapped over lines is one line", () => {
  assert.equal(titleFromMarkdown("A long title\nthat wraps\n===\n\nText.\n", "fb"), "A long title that wraps");
  assert.equal(renderMarkdown("A long title\nthat wraps\n===\n").title, "A long title that wraps");
  assert.equal(titleFromMarkdown("---\ntitle: \"Two  spaces\tand a tab\"\n---\n", "fb"), "Two spaces and a tab");
});

test("a block scalar title is not a title, so the heading names the page", () => {
  for (const marker of ["|", ">", "|-", ">-", "|+", ">2"]) {
    assert.equal(frontMatterTitle(`---\ntitle: ${marker}\n  Long\n---\n`), null, marker);
    assert.equal(titleFromMarkdown(`---\ntitle: ${marker}\n  Long\n---\n# Heading\n`, "fb"), "Heading", marker);
  }
});

test("a trailing comment is not part of a title", () => {
  assert.equal(frontMatterTitle("---\ntitle: Plan # draft\n---\n"), "Plan");
  assert.equal(frontMatterTitle("---\ntitle: \"Plan\" # draft\n---\n"), "Plan");
  assert.equal(frontMatterTitle("---\ntitle: 'Plan # one' # draft\n---\n"), "Plan # one");
  assert.equal(frontMatterTitle("+++\ntitle = \"T\" # comment\n+++\n"), "T");
  // Not a comment: a # with no space before it is part of the value.
  assert.equal(frontMatterTitle("---\ntitle: C# notes\n---\n"), "C# notes");
  assert.equal(frontMatterTitle("---\ntitle: # nothing\n---\n"), null);
});

test("a title is read in time that grows with its line, however many spaces it holds", () => {
  const { frontMatterTitle } = require("../lib/lib/markdown/frontmatter.js");
  const spaces = " ".repeat(100_000);
  const started = performance.now();
  assert.equal(frontMatterTitle(`---\ntitle: a${spaces}b\n---\n`), "a b");
  assert.equal(frontMatterTitle(`---\ntitle: a${spaces}#b${spaces} # c\n---\n`), "a");
  assert.equal(frontMatterTitle(`+++\ntitle = a${spaces}b${spaces}\n+++\n`), "a b");
  // A pattern that looked for the end of the spaces from each of them took twelve seconds over this many.
  assert.ok(performance.now() - started < 5_000 * SLACK);
});

test("a comment starts at a # after a space or a tab, and nowhere else", () => {
  const { frontMatterTitle } = require("../lib/lib/markdown/frontmatter.js");
  for (const [value, want] of [["C# notes", "C# notes"], ["a#b #c", "a#b"], ["a\t# c", "a"], ["#all", null], ["a  #", "a"], ["'q # q' # c", "q # q"], ["a## b", "a## b"]]) {
    assert.equal(frontMatterTitle(`---\ntitle: ${value}\n---\n`), want, value);
  }
});
