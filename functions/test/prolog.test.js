// SPDX-License-Identifier: Apache-2.0
// A saved HTML page keeps the prolog and tail its author wrote around the editor's <html> element (SPEC §11).

const test = require("node:test");
const assert = require("node:assert/strict");

const { keepProlog } = require("../lib/lib/prolog.js");

const base = "<!doctype html>\n<!-- SPDX-License-Identifier: CC-BY-4.0 -->\n<html lang=\"en\"><body><p>a</p></body></html>\n";
const edited = "<!DOCTYPE html>\n<html lang=\"en\"><head></head><body><p>b</p></body></html>";

test("prolog and tail are the base's", () =>
  assert.equal(
    keepProlog(base, edited),
    "<!doctype html>\n<!-- SPDX-License-Identifier: CC-BY-4.0 -->\n<html lang=\"en\"><head></head><body><p>b</p></body></html>\n",
  ));

test("a comment mentioning <html> in the prolog is skipped", () => {
  const b = "<!-- see <html> -->\n<html><body>a</body></html>\n";
  assert.equal(keepProlog(b, "<!DOCTYPE html>\n<html><body>b</body></html>"), "<!-- see <html> -->\n<html><body>b</body></html>\n");
});

test("a base without an html tag leaves the edit alone", () => assert.equal(keepProlog("<p>x</p>", edited), edited));

test("an edit without an html tag is returned unchanged", () => assert.equal(keepProlog(base, "<p>x</p>"), "<p>x</p>"));

test("a base with content before <html> that is not prolog is not kept", () =>
  assert.equal(keepProlog("<p>x</p><html><body></body></html>", edited), edited));

test("a base without </html> keeps its trailing whitespace", () =>
  assert.equal(keepProlog("<html><body>a</body>\n\n", "<!DOCTYPE html>\n<html><body>b</body></html>"), "<html><body>b</body></html>\n\n"));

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
  const b = "<html><body>a</body></html>\n<!-- </html> -->\n";
  assert.equal(keepProlog(b, "<html><body>b</body></html>"), "<html><body>b</body></html>\n<!-- </html> -->\n");
});

test("a </html> in a trailing script falls back to the trailing whitespace", () => {
  const b = "<html><body>a</body></html>\n<script>x = '</html>'</script>\n";
  assert.equal(keepProlog(b, "<html><body>b</body></html>"), "<html><body>b</body></html>\n");
});

test("a base with no real close and one in its body text keeps only trailing whitespace", () => {
  const b = "<html><body>say </html> now</body>\n";
  assert.equal(keepProlog(b, "<html><body>b</body></html>"), "<html><body>b</body></html>\n");
});

test("a trailing tail is found in linear time", { timeout: 5000 }, () => {
  const probes = [
    ["<html><body>a</body></html>" + " ".repeat(100_000) + "x", "<html><body>b</body></html>"],
    ["<html><body>a</body></html>\n" + "<!-- </html> -->".repeat(6000) + "x", "<html><body>b</body></html>"],
    ["<html><body>a</body></html>" + "<!-- </html> -->".repeat(6000) + "\n", null],
    ["<html><body>a</body></html>" + "</html><!--".repeat(6000), "<html><body>b</body></html>"],
  ];
  for (const [b, tail] of probes) {
    const t = process.hrtime.bigint();
    const out = keepProlog(b, "<html><body>b</body></html>");
    const ms = Number(process.hrtime.bigint() - t) / 1e6;
    assert.ok(ms < 100, `took ${ms} ms`);
    if (tail === null) assert.equal(out, "<html><body>b</body></html>" + b.slice("<html><body>a</body></html>".length));
    else assert.equal(out, tail);
  }
});
