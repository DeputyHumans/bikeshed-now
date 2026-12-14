// SPDX-License-Identifier: Apache-2.0
// A saved HTML page keeps the prolog and tail its author wrote around the editor's <html> element (SPEC §11).

const test = require("node:test");
const assert = require("node:assert/strict");
const { readdirSync, readFileSync, existsSync } = require("node:fs");
const { join } = require("node:path");
// turndown's own DOM, a parser that follows the HTML standard's tree construction; tests only.
const domino = require("@mixmark-io/domino");

const { keepProlog } = require("../lib/lib/prolog.js");

/**
 * What the editor posts for a page: the browser parses it, `edit` changes the
 * DOM, and serializeCleanHtml writes a doctype and the document element. The
 * parser moves whitespace after </html> into <body>, which is what a
 * hand-written edited string misses.
 */
function post(html, edit) {
  const doc = domino.createDocument(html);
  if (edit) edit(doc);
  return (doc.doctype ? "<!DOCTYPE html>\n" : "") + doc.documentElement.outerHTML;
}

/** What a browser builds from a page: the element tree, and the comments the document holds around it. */
function dom(html) {
  const doc = domino.createDocument(html);
  const nodes = Array.from(doc.childNodes);
  const at = nodes.indexOf(doc.documentElement);
  const comments = (list) => list.filter((n) => n.nodeType === 8).map((n) => n.data);
  return { before: comments(nodes.slice(0, at)), html: doc.documentElement.outerHTML, after: comments(nodes.slice(at + 1)) };
}

/** The person's edit: the first paragraph's words. */
const reword = (doc) => {
  doc.querySelector("p").textContent = "b";
};

const PAGE = "<!doctype html>\n<!-- SPDX-License-Identifier: CC-BY-4.0 -->\n<html lang=\"en\">\n<head>\n<title>T</title>\n</head>\n<body>\n<p>a</p>\n</body>\n</html>\n";
const SAMPLES = join(__dirname, "..", "..", "content");

const bases = [
  ["an authored page", PAGE],
  ["a comment after </html>", PAGE.replace("</html>\n", "</html>\n<!-- built by hand -->\n")],
  ["two comments and blank lines after </html>", PAGE.replace("</html>\n", "</html>\n\n<!-- one -->\n<!-- two -->\n\n")],
  ["crlf line ends", PAGE.replace(/\n/g, "\r\n")],
  ["no final newline", PAGE.replace(/\n$/, "")],
  ["upper case", "<!DOCTYPE HTML>\n<HTML><BODY><P>a</P>\n</BODY>\n</HTML>\n"],
  ["a comment between </body> and </html>", PAGE.replace("</body>\n</html>", "</body>\n<!-- x -->\n</html>")],
  ["no </body>", "<html><body><p>a</p>\n</html>\n"],
  ["no </html>", "<html><body><p>a</p>\n\n"],
  ["a </html> in a trailing script", "<html><body><p>a</p></body></html>\n<script>x = '</html>'</script>\n"],
  ["an unclosed element at </body>", "<html><body><div><p>a</p></body></html>\n<!-- c -->\n"],
  // Not whitespace to the parser: it and the comment after it go into <body>.
  ["a no-break space after </html>", "<html><body><p>a</p></body></html>\n\u00a0<!-- c -->\n"],
  ...readdirSync(SAMPLES)
    .map((name) => join(SAMPLES, name, "bundle", "index.html"))
    .filter((file) => existsSync(file))
    .map((file) => [file.slice(SAMPLES.length + 1), readFileSync(file, "utf8")]),
];

test("a save gives the browser the DOM it edited, and the comments the base had around it", () => {
  for (const [name, base] of bases) {
    const edited = post(base, reword);
    const out = keepProlog(base, edited);
    const want = dom(base);
    const got = dom(out);
    assert.equal(got.html, dom(edited).html, `${name}: the element tree is the edited one`);
    assert.deepEqual(got.before, want.before, `${name}: the comments before <html> are the base's`);
    assert.deepEqual(got.after, want.after, `${name}: the comments after </html> are the base's`);
  }
});

test("three save cycles leave the page byte for byte as the first save wrote it", () => {
  for (const [name, base] of bases) {
    const first = keepProlog(base, post(base, reword));
    let page = first;
    for (let cycle = 1; cycle <= 3; cycle++) {
      page = keepProlog(page, post(page));
      assert.equal(page, first, `${name}: cycle ${cycle}`);
    }
  }
});

test("the base's tail after </html>, its final newline included, is kept as written", () => {
  for (const [name, base] of bases) {
    if (name === "an unclosed element at </body>") continue; // the "otherwise" case below
    const tail = /<\/html>((?:[\t\n\f\r ]|<!--[\s\S]*?-->)*)$/i.exec(base)?.[1] ?? /[\t\n\f\r ]*$/.exec(base)[0];
    assert.ok(keepProlog(base, post(base, reword)).endsWith(tail), `${name}: ends with ${JSON.stringify(tail)}`);
  }
});

test("the newline a browser moved into <body> goes back after </html>, once", () => {
  const base = "<!doctype html>\n<!-- SPDX-License-Identifier: CC-BY-4.0 -->\n<html lang=\"en\"><body><p>a</p></body></html>\n";
  const edited = post(base, reword);
  assert.equal(edited, "<!DOCTYPE html>\n<html lang=\"en\"><head></head><body><p>b</p>\n</body></html>");
  assert.equal(
    keepProlog(base, edited),
    "<!doctype html>\n<!-- SPDX-License-Identifier: CC-BY-4.0 -->\n<html lang=\"en\"><head></head><body><p>b</p></body></html>\n",
  );
});

test("a body that does not end with the tail's whitespace gets the tail's comments only", () => {
  // The parser put the whitespace inside the unclosed <div>, not at the end of <body>.
  const base = "<html><body><div>a</body></html>\n<!-- c -->\n";
  const edited = post(base);
  assert.equal(edited, "<html><head></head><body><div>a\n\n</div></body></html>");
  assert.equal(keepProlog(base, edited), "<html><head></head><body><div>a\n\n</div></body></html><!-- c -->");
  // And an edit posted by something other than a browser never grows the page.
  assert.equal(keepProlog("<html><body>a</body></html>\n", "<html><body>b</body></html>"), "<html><body>b</body></html>");
});

test("a comment mentioning <html> in the prolog is skipped", () => {
  const b = "<!-- see <html> -->\n<html><body><p>a</p></body></html>\n";
  assert.equal(keepProlog(b, post(b, reword)), "<!-- see <html> -->\n<html><head></head><body><p>b</p></body></html>\n");
});

test("a base without an html tag leaves the edit alone", () => {
  const edited = post(PAGE, reword);
  assert.equal(keepProlog("<p>x</p>", edited), edited);
});

test("an edit without an html tag is returned unchanged", () => assert.equal(keepProlog(PAGE, "<p>x</p>"), "<p>x</p>"));

test("a base with content before <html> that is not prolog is not kept", () => {
  const edited = post(PAGE, reword);
  assert.equal(keepProlog("<p>x</p><html><body></body></html>", edited), edited);
});

test("a base without </html> keeps its trailing whitespace", () => {
  const b = "<html><body><p>a</p></body>\n\n";
  assert.equal(keepProlog(b, post(b, reword)), "<html><head></head><body><p>b</p></body></html>\n\n");
});

test("an xml declaration is part of the prolog", () =>
  assert.equal(
    keepProlog("<?xml version=\"1.0\"?>\n<!DOCTYPE html>\n<html><body>a</body></html>", "<!DOCTYPE html>\n<html><body>b</body></html>"),
    "<?xml version=\"1.0\"?>\n<!DOCTYPE html>\n<html><body>b</body></html>",
  ));

test("odd input never throws", () => {
  for (const [b, e] of [["", ""], ["<html", "<html"], ["<!--", "<html></html>"], ["<html>", "</html><html>"]]) {
    assert.equal(typeof keepProlog(b, e), "string");
  }
});

test("a </html> inside a trailing comment is not the tail's start", () => {
  for (const b of ["<html><body><p>a</p></body></html>\n<!-- </html> -->\n", "<html><body><p>a</p></body></html>\n<!-- </html> <!-- x -->\n"]) {
    const tail = b.slice(b.indexOf("</html>") + "</html>".length);
    assert.equal(keepProlog(b, post(b, reword)), `<html><head></head><body><p>b</p></body></html>${tail}`, b);
  }
});

test("a </html> in a trailing script falls back to the trailing whitespace", () => {
  const b = "<html><body><p>a</p></body></html>\n<script>x = '</html>'</script>\n";
  assert.equal(keepProlog(b, post(b, reword)), "<html><head></head><body><p>b</p>\n<script>x = '</html>'</script></body></html>\n");
});

test("a base with no real close and one in its body text keeps only trailing whitespace", () => {
  const b = "<html><body><p>say </html> now</p></body>\n";
  const edited = post(b);
  assert.equal(edited, "<html><head></head><body><p>say  now</p>\n</body></html>");
  assert.equal(keepProlog(b, edited), "<html><head></head><body><p>say  now</p></body></html>\n");
});

test("a trailing tail is found in linear time", { timeout: 5000 }, () => {
  const head = "<html><body>a</body></html>";
  const edited = "<html><body>b\n</body></html>";
  const probes = [
    [head + " ".repeat(100_000) + "x", edited],
    [head + "\n" + "<!-- </html> -->".repeat(6000) + "x", edited],
    [head + "<!-- </html> -->".repeat(6000) + "\n", null],
    [head + "</html><!--".repeat(6000), edited],
  ];
  for (const [b, tail] of probes) {
    const t = process.hrtime.bigint();
    const out = keepProlog(b, edited);
    const ms = Number(process.hrtime.bigint() - t) / 1e6;
    assert.ok(ms < 100, `took ${ms} ms`);
    if (tail === null) assert.equal(out, "<html><body>b</body></html>" + b.slice(head.length));
    else assert.equal(out, tail);
  }
});

/** A page's two ends as a save reads them when it is larger than both together. */
const endsOf = (page, bytes) => ({ head: page.slice(0, bytes), tail: page.slice(-bytes), whole: false });

test("a page read as its two ends keeps its prolog and tail as a whole read does", () => {
  const filler = `<p>${"word ".repeat(40_000)}</p>\n`;
  const page = PAGE.replace("<p>a</p>\n", `<p>a</p>\n${filler}`).replace("</html>\n", "</html>\n<!-- end -->\n");
  const edited = post(page, reword);
  const out = keepProlog(endsOf(page, 65_536), edited);
  assert.equal(out, keepProlog(page, edited));
  assert.ok(out.startsWith("<!doctype html>\n<!-- SPDX-License-Identifier: CC-BY-4.0 -->\n<html"));
  assert.ok(out.endsWith("</html>\n<!-- end -->\n"));
  assert.equal(dom(out).html, dom(edited).html);
});

test("a prolog that does not end within the head leaves the edit alone", () => {
  const page = `<!-- ${"licence text ".repeat(10_000)}-->\n<html><body><p>a</p></body></html>\n`;
  const edited = post(page, reword);
  assert.notEqual(keepProlog(page, edited), edited, "read whole, the prolog is kept");
  assert.equal(keepProlog(endsOf(page, 65_536), edited), edited);
});

test("a real </html> that is not within the tail leaves the edit alone", () => {
  const page = `<html><body><p>a</p></body></html>\n<!-- ${"notes ".repeat(20_000)}-->\n`;
  const edited = post(page, reword);
  assert.notEqual(keepProlog(page, edited), edited, "read whole, the tail is kept");
  // The tail's window starts inside the comment, so no close in it is clean.
  assert.equal(keepProlog(endsOf(page, 65_536), edited), edited);
  // Where a whole read falls back to the trailing whitespace, two ends do not guess.
  const scripted = `<html><body><p>a</p></body></html>\n<script>x = '</html>'</script>\n`;
  const ends = { head: scripted, tail: scripted.slice(10), whole: false };
  assert.equal(keepProlog(ends, post(scripted, reword)), post(scripted, reword));
});

test("a raw page posted with a final newline after </html> keeps it, byte for byte", () => {
  const raw = "<!doctype html><html><head></head><body><p>b</p></body></html>\n";
  assert.equal(keepProlog("<!doctype html><html><head></head><body><p>a</p></body></html>\n", raw), raw);
  assert.equal(keepProlog(PAGE, raw), "<!doctype html>\n<!-- SPDX-License-Identifier: CC-BY-4.0 -->\n" + raw.slice("<!doctype html>".length));
});

test("a raw page posted with no final newline gets none", () => {
  const raw = "<html><head></head><body><p>b</p></body></html>";
  assert.equal(keepProlog("<html><body><p>a</p></body></html>\n", raw), raw);
});

test("a browser page saved three times in a row does not grow", () => {
  const base = "<!doctype html>\n<html lang=\"en\"><body><p>a</p></body></html>\n";
  const first = keepProlog(base, post(base));
  assert.equal(first, "<!doctype html>\n<html lang=\"en\"><head></head><body><p>a</p></body></html>\n");
  let page = first;
  for (let i = 0; i < 3; i++) page = keepProlog(page, post(page));
  assert.equal(page, first);
});

test("a page with a comment before <html> and a final newline keeps both", () => {
  const base = "<!-- c -->\n<html><head></head><body><p>a</p></body></html>\n";
  const raw = "<!-- c -->\n<html><head></head><body><p>b</p></body></html>\n";
  assert.equal(keepProlog(base, raw), raw);
});

test("what a page sent whole holds around its html element stays as sent", () => {
  const base = "<!doctype html>\n<!-- licence -->\n<html><body><p>a</p></body></html>\n<!-- base -->\n";
  const body = "<html><body><p>b</p></body></html>";
  for (const tail of ["\n<!-- added -->", "<!-- added -->\n", "\n<!-- shows </html> in it -->\n", "\n<!-- one -->\n<!-- two -->", "\nwords after\n", "<script>x()</script>"]) {
    assert.equal(keepProlog(base, `<!DOCTYPE html>\n${body}${tail}`), `<!doctype html>\n<!-- licence -->\n${body}${tail}`, tail);
  }
  const own = `<!DOCTYPE html>\n<!-- a new licence -->\n${body}`;
  assert.equal(keepProlog(base, own), `${own}<!-- base -->`);
  // The editor's own post, and one with only a newline after it, still take the base's ends.
  assert.equal(keepProlog(base, `<!DOCTYPE html>\n${body}\n`), `<!doctype html>\n<!-- licence -->\n${body}<!-- base -->\n`);
});

test("a long page sent whole is laid over its base in linear time", () => {
  const raw = `<!DOCTYPE html>\n<html><body><p>b</p></body></html>\n<!-- ${"a late autosave, padded ".repeat(170_000)} -->`;
  const t = performance.now();
  assert.ok(keepProlog("<!DOCTYPE html>\n<html><body><p>a</p></body></html>\n", raw) === raw, "the page comes back byte for byte");
  assert.ok(performance.now() - t < 2_000);
});
