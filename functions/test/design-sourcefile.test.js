// SPDX-License-Identifier: Apache-2.0
// DESIGN.md, VOICE.md and AGENTS.md go through the editor and come back as themselves (SPEC §25, §26).

const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync, readdirSync, existsSync } = require("node:fs");
const { join } = require("node:path");

const { sourceToHtml, htmlToSource, isEditableFile } = require("../lib/lib/design/sourcefile.js");

const ROOT = join(__dirname, "..", "..");
const sources = [
  ["fixtures/acme/DESIGN.md", readFileSync(join(__dirname, "fixtures", "design", "acme", "DESIGN.md"), "utf8")],
  ...readdirSync(join(ROOT, "content", "designs")).flatMap((c) => (existsSync(join(ROOT, "content", "designs", c, "folder.json")) ? readdirSync(join(ROOT, "content", "designs", c)).map((d) => join(c, d)) : [])).flatMap((d) =>
    ["DESIGN.md", "VOICE.md", "AGENTS.md"]
      .map((f) => join(ROOT, "content", "designs", d, "bundle", f))
      .filter((p) => existsSync(p))
      .map((p) => [p.slice(ROOT.length + 1), readFileSync(p, "utf8")]),
  ),
];

test("only a design's sources and instructions for agents open in the source editor", () => {
  assert.deepEqual(["DESIGN.md", "VOICE.md", "AGENTS.md", "index.md", "../DESIGN.md"].map(isEditableFile), [true, true, true, false, false]);
});

test("the front matter is shown as a YAML block the editor can change", () => {
  const html = sourceToHtml("---\nname: Acme\ncolors:\n  primary: \"#1A4D8F\"\n---\n\n## Overview\n\nCalm.\n", "Acme");
  assert.match(html, /<pre data-front-matter=""><code class="language-yaml">name: Acme\ncolors:\n  primary: &quot;#1A4D8F&quot;\n<\/code><\/pre>/);
  assert.match(html, /<h2>Overview<\/h2>/);
});

test("a file saved untouched is the file it was made from, for every built-in source", () => {
  assert.ok(sources.length >= 10, `${sources.length} sources`);
  for (const [name, original] of sources) {
    assert.equal(htmlToSource(sourceToHtml(original, "x"), original), original, name);
  }
});

test("an edited token goes back into the front matter, and nothing else moves", () => {
  const original = "---\nname: Acme\ncolors:\n  primary: \"#1A4D8F\"\n---\n\n## Overview\n\nCalm.\n";
  const edited = sourceToHtml(original, "Acme").replace("#1A4D8F", "#0F3D78");
  assert.equal(htmlToSource(edited, original), original.replace("#1A4D8F", "#0F3D78"));
});

test("a token edited in a file with tables changes that token and not one table", () => {
  // The serializer writes a table's rule row its own way; a part left alone is kept as written.
  const [, original] = sources.find(([name]) => name === "content/designs/quiet-and-classic/accessible/bundle/DESIGN.md");
  assert.match(original, /\|---\|---\|---\|/);
  const edited = sourceToHtml(original, "x").replace("#0b4a9e", "#0a4590");
  assert.equal(htmlToSource(edited, original), original.replace('primary: "#0b4a9e"', 'primary: "#0a4590"'));
});

test("a file with no front matter is plain Markdown both ways", () => {
  const agents = "# Instructions for agents\n\n## Rules\n\n- Recheck every total after any edit.\n";
  assert.equal(htmlToSource(sourceToHtml(agents, "x"), agents), agents);
});

test("a template's AGENTS.md edited in the browser keeps both parts in their tags", () => {
  // Rendered as they are, the tags were split by the page's sections: one edit left the working part outside its tag.
  const original = "<making-a-document>\n\n- **Ask first:** the client.\n\n</making-a-document>\n\n<working-on-the-document>\n\n## What this is\n\nAn invoice.\n\n## Rules\n\n- Recheck every total.\n\n</working-on-the-document>\n";
  const html = sourceToHtml(original, "x");
  assert.equal(htmlToSource(html, original), original, "saved untouched, it is the file");
  assert.equal(htmlToSource(html.replace("An invoice.", "An invoice for a client."), original), original.replace("An invoice.", "An invoice for a client."));
});

test("every built-in template's AGENTS.md comes back as itself, and an edit stays inside its part", () => {
  const { taggedPart, workingPart } = require("../lib/lib/instructions.js");
  const found = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const at = join(dir, e.name);
      if (e.isDirectory()) walk(at);
      else if (e.name === "AGENTS.md" && dir.endsWith("bundle")) found.push(at);
    }
  };
  walk(join(ROOT, "content", "templates"));
  assert.ok(found.length >= 60, `${found.length} templates`);
  for (const at of found) {
    const original = readFileSync(at, "utf8");
    const html = sourceToHtml(original, "x");
    assert.equal(htmlToSource(html, original), original, at);
    const first = /^## (.+)$/m.exec(workingPart(original) ?? "");
    assert.ok(first, `${at}: a working part with a heading`);
    const edited = htmlToSource(html.replace(`<h2>${first[1]}</h2>`, `<h2>${first[1]} (edited)</h2>`), original);
    // The part's headings, edited one included, are still what its tag holds. (Its prose is the serializer's to
    // normalize: a bare <date> in a sentence is raw HTML to Markdown, and comes back closed.)
    const headings = (text) => (text ?? "").match(/^## .+$/gm);
    assert.deepEqual(headings(workingPart(edited)), headings(workingPart(original)).map((h) => (h === `## ${first[1]}` ? `${h} (edited)` : h)), at);
    assert.ok(taggedPart(edited, "making-a-document"), `${at}: the making part is still in its tag`);
  }
});

// --- Every form of front matter the page's renderer hides ---------------------------------------

const BODY = "\n# Rules\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\nCalm words.\n";
const crlf = (text) => text.replace(/\n/g, "\r\n");
/** The page between its `<main>` tags. */
const pageOf = (html) => html.slice(html.indexOf("<main>") + 6, html.lastIndexOf("</main>"));
/** `[what, the block's exact bytes, what its fenced block shows, its language]` */
const forms = [
  ["YAML", "---\ntitle: Acme\n---\n", "title: Acme", "yaml"],
  ["TOML", '+++\ntitle = "Acme"\n\n[owner]\nteam = "docs"\n+++\n', 'title = "Acme"\n\n[owner]\nteam = "docs"', "toml"],
  ["YAML after a byte order mark", "\uFEFF---\ntitle: Acme\n---\n", "title: Acme", "yaml"],
  ["TOML after a byte order mark", "\uFEFF+++\ntitle = 1\n+++\n", "title = 1", "toml"],
  ["YAML with spaces after its fences", "---  \ntitle: Acme\n---\t \n", "title: Acme", "yaml"],
  ["CRLF YAML", "---\r\ntitle: Acme\r\nteam: docs\r\n---\r\n", "title: Acme\nteam: docs", "yaml"],
  ["CRLF TOML", "+++\r\ntitle = 1\r\n+++\r\n", "title = 1", "toml"],
  ["an empty YAML block", "---\n---\n", "", "yaml"],
  ["an empty TOML block", "+++\n+++\n", "", "toml"],
  ["a block of one blank line", "---\n\n---\n", "", "yaml"],
  ["YAML holding a line of three backticks", "---\nexample: |\n  ```js\n  let a;\n  ```\n---\n", "example: |\n  ```js\n  let a;\n  ```", "yaml"],
  ["YAML holding them at the margin, which only the design parsers take", "---\na: 1\n```\n````\n---\n", "a: 1\n```\n````", "yaml"],
  ["a block of prose, which only the design parsers take", "---\nSome prose between two rules.\n---\n", "Some prose between two rules.", "yaml"],
];
const escapeHtml = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const bodyFor = (block) => (block.includes("\r\n") ? crlf(BODY) : BODY);

for (const [what, block, inner, lang] of forms) {
  const original = block + bodyFor(block);

  test(`${what} is shown in the editor, and a file saved untouched is the file`, () => {
    const html = sourceToHtml(original, "x");
    assert.ok(pageOf(html).includes(`<pre data-front-matter=""><code class="language-${lang}">${escapeHtml(inner)}`), pageOf(html));
    assert.match(html, /<h1>Rules<\/h1>/);
    assert.equal(htmlToSource(html, original), original);
  });

  test(`${what} keeps its exact bytes when only the body is edited`, () => {
    const saved = htmlToSource(sourceToHtml(original, "x").replace("Calm words.", "Quiet words."), original);
    assert.ok(saved.startsWith(block), JSON.stringify(saved));
    const body = saved.slice(block.length);
    assert.match(body, /^\r?\n# Rules\r?\n/);
    assert.match(body, /Quiet words\.\r?\n$/);
    assert.equal(/\r\n/.test(body), block.includes("\r\n"), "in the file's own line ending");
    if (block.includes("\r\n")) assert.equal(/[^\r]\n/.test(body), false, "and no other");
    // And the next save of what was saved finds nothing to change.
    assert.equal(htmlToSource(sourceToHtml(saved, "x"), saved), saved);
  });

  test(`${what} edited in the editor goes back between its own fences, and the body keeps its bytes`, () => {
    const html = sourceToHtml(original, "x");
    const at = `<pre data-front-matter=""><code class="language-${lang}">`;
    const edited = html.replace(at, `${at}first: 1\n`);
    const [, open] = /^([^\n]*\n)/.exec(block);
    const eol = block.includes("\r\n") ? "\r\n" : "\n";
    const close = block.trimEnd().split("\n").pop() + block.slice(block.trimEnd().length);
    assert.equal(htmlToSource(edited, original), `${open}first: 1${eol}${inner === "" ? "" : inner.replace(/\n/g, eol) + eol}${close}${bodyFor(block)}`);
  });

  if (inner !== "") {
    test(`${what} deleted in the editor is deleted from the file`, () => {
      const edited = sourceToHtml(original, "x").replace(/<pre data-front-matter=""><code class="language-(?:yaml|toml)">[\s\S]*?<\/code><\/pre>/, "");
      assert.match(htmlToSource(edited, original), block.includes("\r\n") ? /^# Rules\r\n/ : /^# Rules\n/);
    });
  }
}

test("a front matter block that ends the file takes a body after it on a line of its own", () => {
  for (const original of ["+++\na = 1\n+++", "---\na: 1\n---", "---\r\na: 1\r\n---"]) {
    const html = sourceToHtml(original, "x");
    assert.equal(htmlToSource(html, original), original);
    const eol = original.includes("\r\n") ? "\r\n" : "\n";
    assert.equal(htmlToSource(html.replace("</main>", "<p>New.</p></main>"), original), `${original}${eol}${eol}New.${eol}`);
  }
});

test("a block of the body's own is never taken for front matter that was empty or deleted", () => {
  const own = "\n```yaml\nsample: 1\n```\n\nCalm words.\n";
  const empty = `---\n---\n${own}`;
  assert.equal(htmlToSource(sourceToHtml(empty, "x").replace("Calm", "Quiet"), empty), empty.replace("Calm", "Quiet"));
  assert.equal(htmlToSource(sourceToHtml(empty, "x").replace("sample: 1", "sample: 2"), empty), empty.replace("sample: 1", "sample: 2"));
  const full = `---\ntitle: Acme\n---\n${own}`;
  const deleted = sourceToHtml(full, "x").replace(/<pre[^>]*><code class="language-yaml">title[\s\S]*?<\/pre>/, "");
  assert.equal(htmlToSource(deleted, full), own.slice(1));
  // Nor is it when the person changed it too, or the body opens with two, nor when the page is all it has left.
  assert.equal(htmlToSource(deleted.replace("sample: 1", "sample: 2"), full), own.slice(1).replace("sample: 1", "sample: 2"));
  const two = own.replace("Calm", "```yaml\nother: 1\n```\n\nCalm");
  for (const block of ["---\n---\n", "+++\n+++\n"]) assert.equal(htmlToSource(sourceToHtml(block + two, "x").replace("Calm", "Quiet"), block + two), (block + two).replace("Calm", "Quiet"));
  const both = `---\ntitle: Acme\n---\n${two}`;
  assert.equal(htmlToSource(sourceToHtml(both, "x").replace(/<pre[^>]*><code class="language-yaml">title[\s\S]*?<\/pre>/, ""), both), two.slice(1));
  // And the front matter goes on being that with words typed above it, or its block's elements changed.
  const above = sourceToHtml(full, "x").replace("<main>", "<main><p>First.</p>");
  assert.equal(htmlToSource(above, full), full.replace(own, `\nFirst.\n${own}`));
  const broken = sourceToHtml(full, "x").replace('<code class="language-yaml">title: Acme\n</code>', "title: Acme<br><span>team: docs</span>");
  assert.equal(htmlToSource(broken, full), full.replace("title: Acme", "title: Acme\nteam: docs"));
});

test("a page opened before the front matter's block was marked still saves into it", () => {
  const original = "---\ntitle: Acme\n---\n\n# Rules\n\nCalm words.\n";
  const page = sourceToHtml(original, "x").replace(/ data-front-matter="[^"]*"/g, "");
  assert.doesNotMatch(page, /data-front-matter/);
  assert.equal(htmlToSource(page, original), original);
  assert.equal(htmlToSource(page.replace("title: Acme", "title: Better").replace("Calm", "Quiet"), original), original.replace("Acme", "Better").replace("Calm", "Quiet"));
});

test("a file with CRLF line endings keeps them when it has no front matter, and when that is deleted", () => {
  const plain = crlf("# Rules\n\n* One\n\nCalm words.\n");
  assert.equal(htmlToSource(sourceToHtml(plain, "x").replace("Calm", "Quiet"), plain), crlf("# Rules\n\n- One\n\nQuiet words.\n"));
  const full = `${crlf("---\ntitle: Acme\n---\n\n")}${plain}`;
  assert.equal(htmlToSource(sourceToHtml(full, "x").replace(/<pre[^>]*>[\s\S]*?<\/pre>/, ""), full), crlf("# Rules\n\n- One\n\nCalm words.\n"));
});

test("a template's AGENTS.md with TOML front matter keeps it and both parts' tags through an edit", () => {
  const original = "+++\ntitle = \"Invoice\"\n+++\n\n<making-a-document>\n\n- **Ask first:** the client.\n\n</making-a-document>\n\n<working-on-the-document>\n\n## What this is\n\nAn invoice.\n\n</working-on-the-document>\n";
  const html = sourceToHtml(original, "x");
  assert.equal(htmlToSource(html, original), original);
  assert.equal(htmlToSource(html.replace("An invoice.", "An invoice for a client."), original), original.replace("An invoice.", "An invoice for a client."));
});

test("a rule and a heading that open a file are its page, not front matter, as the renderer has them", () => {
  const original = "+++\n\nSome words.\n\n+++\n\nCalm words.\n";
  assert.equal(htmlToSource(sourceToHtml(original, "x").replace("Calm", "Quiet"), original), original.replace("Calm", "Quiet"));
});
