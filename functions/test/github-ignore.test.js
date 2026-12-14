// SPDX-License-Identifier: Apache-2.0
// What .bikeshedignore leaves alone, read as git reads a .gitignore at a repository's root (SPEC §27).

const { test } = require("node:test");
const assert = require("node:assert/strict");

/** Required when a test runs, so a missing module fails the tests that use it and not the whole file. */
const ignore = () => require("../lib/lib/github/ignore.js");

/** `(patterns, path, dir) → ignored`, every row named for what it shows. */
const table = [
  // Blank lines and comments.
  ["a blank line matches nothing", ["", "   "], "a", false, false],
  ["a line starting with # is a comment", ["#foo"], "#foo", false, false],
  ["\\# is a pattern that starts with #", ["\\#foo"], "#foo", false, true],
  ["a # later in a line is part of the pattern", ["a#b"], "a#b", false, true],

  // Trailing spaces.
  ["trailing spaces are trimmed", ["foo   "], "foo", false, true],
  ["a trailing space quoted with a backslash stays", ["foo\\ "], "foo ", false, true],
  ["a quoted trailing space is needed in the name", ["foo\\ "], "foo", false, false],
  ["only the spaces after a quoted one are trimmed", ["foo\\  "], "foo ", false, true],
  ["leading spaces are part of the pattern", [" foo"], "foo", false, false],
  ["a line ending in CRLF reads as one ending in LF", ["foo\r"], "foo", false, true],

  // Negation.
  ["! re-includes what an earlier pattern excluded", ["*.html", "!foo.html"], "foo.html", false, false],
  ["what ! doesn't name stays excluded", ["*.html", "!foo.html"], "bar.html", false, true],
  ["the last pattern that matches decides", ["!foo.html", "*.html"], "foo.html", false, true],
  ["a file beneath an excluded directory can't be re-included", ["build/", "!build/keep.txt"], "build/keep.txt", false, true],
  ["nor can a directory beneath one", ["build/", "!build/keep/"], "build/keep", true, true],
  ["a re-included directory's own files are not excluded through it", ["/*", "!/foo"], "foo/x.md", false, false],
  ["\\! is a pattern that starts with !", ["\\!important!.txt"], "!important!.txt", false, true],

  // Where a pattern matches: a slash at the start or in the middle anchors it to the root.
  ["doc/frotz/ matches the directory doc/frotz", ["doc/frotz/"], "doc/frotz", true, true],
  ["doc/frotz/ doesn't match a/doc/frotz", ["doc/frotz/"], "a/doc/frotz", true, false],
  ["frotz/ matches the directory frotz", ["frotz/"], "frotz", true, true],
  ["frotz/ matches the directory a/frotz", ["frotz/"], "a/frotz", true, true],
  ["hello.* matches a file at the root", ["hello.*"], "hello.txt", false, true],
  ["hello.* matches one at any depth", ["hello.*"], "a/hello.java", false, true],
  ["hello.* matches a directory too", ["hello.*"], "a/hello.d", true, true],
  ["/hello.* matches hello.txt", ["/hello.*"], "hello.txt", false, true],
  ["/hello.* matches hello.c", ["/hello.*"], "hello.c", false, true],
  ["/hello.* doesn't match a/hello.java", ["/hello.*"], "a/hello.java", false, false],
  ["doc/frotz matches doc/frotz", ["doc/frotz"], "doc/frotz", false, true],
  ["/doc/frotz matches doc/frotz", ["/doc/frotz"], "doc/frotz", false, true],
  ["doc/frotz doesn't match a/doc/frotz", ["doc/frotz"], "a/doc/frotz", false, false],
  ["/doc/frotz doesn't match a/doc/frotz", ["/doc/frotz"], "a/doc/frotz", false, false],

  // A trailing slash matches directories only.
  ["foo/ matches the directory foo", ["foo/"], "foo", true, true],
  ["foo/ matches what is beneath the directory foo", ["foo/"], "foo/a/b.md", false, true],
  ["foo/ doesn't match a file foo", ["foo/"], "foo", false, false],
  ["foo matches a file foo", ["foo"], "foo", false, true],
  ["foo matches a directory foo, and what is beneath it", ["foo"], "a/foo/b.md", false, true],

  // *, ? and […] never cross a slash.
  ["foo/* matches foo/test.json", ["foo/*"], "foo/test.json", false, true],
  ["foo/* matches the directory foo/bar", ["foo/*"], "foo/bar", true, true],
  // The pattern doesn't match foo/bar/hello.c: with foo/bar re-included, nothing excludes it.
  ["foo/*'s asterisk doesn't match bar/hello.c", ["foo/*", "!foo/bar"], "foo/bar/hello.c", false, false],
  // Without the re-include, it is excluded through its directory, foo/bar.
  ["foo/* excludes foo/bar/hello.c through foo/bar", ["foo/*"], "foo/bar/hello.c", false, true],
  ["? matches one character", ["a?c"], "abc", false, true],
  ["? matches no more than one", ["a?c"], "abbc", false, false],
  ["? doesn't match a slash", ["/a?c"], "a/c", false, false],
  ["a range matches a character in it", ["[a-zA-Z].txt"], "Q.txt", false, true],
  ["a range doesn't match one outside it", ["[a-zA-Z].txt"], "1.txt", false, false],
  ["[!…] matches a character not in it", ["[!a].txt"], "b.txt", false, true],
  ["[!…] doesn't match one in it", ["[!a].txt"], "a.txt", false, false],
  ["[^…] is [!…]", ["[^a].txt"], "a.txt", false, false],
  ["] first in a set is a character of it", ["[]a].txt"], "].txt", false, true],
  ["a class names its characters", ["[[:digit:]].txt"], "7.txt", false, true],
  ["a class names no others", ["[[:digit:]].txt"], "x.txt", false, false],
  ["a set never matches a slash", ["a[/]b"], "a/b", false, false],
  ["* doesn't match a slash", ["/a*b"], "a/b", false, false],
  ["*.[oa] matches an object", ["*.[oa]"], "src/internal.o", false, true],
  ["\\* is an asterisk", ["\\*.md"], "*.md", false, true],
  ["\\* matches no other name", ["\\*.md"], "a.md", false, false],
  ["a set left open matches nothing", ["[ab"], "[ab", false, false],
  ["a trailing backslash matches nothing", ["foo\\"], "foo", false, false],

  // Two asterisks.
  ["**/foo matches foo at the root", ["**/foo"], "foo", false, true],
  ["**/foo matches foo anywhere", ["**/foo"], "a/b/foo", true, true],
  ["**/foo/bar matches bar directly under foo, anywhere", ["**/foo/bar"], "x/foo/bar", false, true],
  ["**/foo/bar matches foo/bar at the root", ["**/foo/bar"], "foo/bar", false, true],
  ["**/foo/bar doesn't match bar further under foo", ["**/foo/bar"], "foo/x/bar", false, false],
  ["abc/** matches a file inside abc", ["abc/**"], "abc/x", false, true],
  ["abc/** matches at any depth inside abc", ["abc/**"], "abc/x/y", false, true],
  ["abc/** doesn't match abc itself", ["abc/**"], "abc", true, false],
  ["abc/** is relative to the root", ["abc/**"], "x/abc/y", false, false],
  ["a/**/b matches a/b", ["a/**/b"], "a/b", false, true],
  ["a/**/b matches a/x/b", ["a/**/b"], "a/x/b", false, true],
  ["a/**/b matches a/x/y/b", ["a/**/b"], "a/x/y/b", false, true],
  ["a/**/b doesn't match a/xb", ["a/**/b"], "a/xb", false, false],
  ["other consecutive asterisks are one asterisk", ["/x/a**b"], "x/axyb", false, true],
  ["which never crosses a slash", ["/x/a**b"], "x/a/b", false, false],
  ["** alone matches everything", ["**"], "a/b/c.md", false, true],

  // The examples git's documentation works through.
  ["an object anywhere", ["*.[oa]", "*.html", "!foo.html"], "file.o", false, true],
  ["an archive anywhere", ["*.[oa]", "*.html", "!foo.html"], "lib.a", false, true],
  ["an object in a directory", ["*.[oa]", "*.html", "!foo.html"], "src/internal.o", false, true],
  ["generated html", ["*.[oa]", "*.html", "!foo.html"], "Documentation/gitignore.html", false, true],
  ["except foo.html, maintained by hand", ["*.[oa]", "*.html", "!foo.html"], "Documentation/foo.html", false, false],
  // The documentation's second .gitignore, in arch/foo/kernel, as the root's file says it.
  ["vmlinux* excludes vmlinux.lds.S", ["vmlinux*"], "arch/foo/kernel/vmlinux.lds.S", false, true],
  ["until it is re-included where it is", ["vmlinux*", "!/arch/foo/kernel/vmlinux*"], "arch/foo/kernel/vmlinux.lds.S", false, false],
  ["everything but foo/bar: foo/bar's files", ["/*", "!/foo", "/foo/*", "!/foo/bar"], "foo/bar/x.md", false, false],
  ["everything but foo/bar: foo/bar", ["/*", "!/foo", "/foo/*", "!/foo/bar"], "foo/bar", true, false],
  ["everything but foo/bar: foo", ["/*", "!/foo", "/foo/*", "!/foo/bar"], "foo", true, false],
  ["everything but foo/bar: foo/baz", ["/*", "!/foo", "/foo/*", "!/foo/bar"], "foo/baz", false, true],
  ["everything but foo/bar: what is beneath foo/qux", ["/*", "!/foo", "/foo/*", "!/foo/bar"], "foo/qux/a.md", false, true],
  ["everything but foo/bar: a file at the root", ["/*", "!/foo", "/foo/*", "!/foo/bar"], "notes.md", false, true],
  // Without the first slash, the wildcard excludes everything within foo/bar too.
  ["* without its slash excludes foo/bar's files", ["*", "!/foo", "/foo/*", "!/foo/bar"], "foo/bar/x.md", false, true],
];

for (const [name, patterns, path, dir, want] of table) {
  test(`gitignore: ${name}`, () => {
    const { parseIgnore, ignores } = ignore();
    assert.equal(ignores(parseIgnore(patterns.join("\n")), path, dir), want, `${JSON.stringify(patterns)} on ${path}${dir ? "/" : ""}`);
  });
}

test("the file's name and its limit", () => {
  const { IGNORE_FILE, IGNORE_MAX_BYTES } = ignore();
  assert.equal(IGNORE_FILE, ".bikeshedignore");
  assert.equal(IGNORE_MAX_BYTES, 1_048_576);
});

test("an empty file, or none, ignores nothing, and the root is never ignored", () => {
  const { parseIgnore, ignores } = ignore();
  assert.equal(ignores(parseIgnore(""), "a.md", false), false);
  assert.equal(ignores(parseIgnore("**"), "", true), false);
});

test("a byte order mark and CRLF line ends read as git reads them", () => {
  const { parseIgnore, ignores } = ignore();
  const rules = parseIgnore("﻿drafts/\r\n*.tmp\r\n");
  assert.equal(ignores(rules, "drafts/a.md", false), true);
  assert.equal(ignores(rules, "a.tmp", false), true);
  assert.equal(ignores(rules, "a.md", false), false);
});

test("the question a pass asks of every path answers as ignores does, each directory's answer kept", () => {
  const { parseIgnore, ignores, ignoring } = ignore();
  for (const [name, patterns, path, dir, want] of table) {
    const rules = parseIgnore(patterns.join("\n"));
    const ask = ignoring(rules);
    // Asked twice, the second answer from what the first kept.
    assert.equal(ask(path, dir), want, name);
    assert.equal(ask(path, dir), ignores(rules, path, dir), name);
  }
});

// --- What one reading may cost ----------------------------------------------------------------

/** A file of nearly 1 MiB, every line the same long pattern, `end` after its run of characters: near misses on a name of the same run. */
const costly = (end = "b*") => {
  const line = `*${"a".repeat(120)}${end}\n`;
  return line.repeat(Math.floor(1_048_576 / line.length));
};
const LONG = "a".repeat(235);

test("a file that costs more to match than a reading may throws the caller's error as the tree is read, and answers nothing", () => {
  const { parseIgnore, ignoring } = ignore();
  class Over extends Error {}
  const tree = Array.from({ length: 60 }, (_, i) => `docs/${i}${LONG}`);
  const started = performance.now();
  let ask;
  assert.throws(() => { ask = ignoring(parseIgnore(costly()), { tree, steps: 3_000_000, over: () => new Over("too much") }); }, Over);
  assert.equal(ask, undefined);
  // It took 23 s before there was a budget. A hundredth of the real one shows it stops, and costs CI, where coverage slows a loop tenfold, nothing.
  assert.ok(performance.now() - started < 15_000);
  // The shape it was found with ends in a character no such name has, which is seen without comparing the rest: it costs next to nothing.
  const cheap = ignoring(parseIgnore(costly("b")), { tree });
  assert.equal(cheap(tree[0], false), false);
});

test("the budget counts steps and never time, so the same file and tree get the same answer, in any order", () => {
  const { parseIgnore, ignoring } = ignore();
  const rules = parseIgnore("*a?b*\n/docs/**/x*y.md\n[a-f]*.tmp\nbuild/\n!*c*\n");
  const tree = Array.from({ length: 200 }, (_, i) => `docs/${i % 7}/aab${i}/x${i}y.md`);
  const passes = (paths, steps) => { try { ignoring(rules, { tree: paths, steps }); return true; } catch { return false; } };
  let [lo, hi] = [0, 1_000_000];
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (passes(tree, mid)) hi = mid; else lo = mid; }
  for (const paths of [tree, [...tree].reverse(), [...tree].sort(), [...tree, ...tree]]) {
    assert.deepEqual([passes(paths, hi), passes(paths, lo)], [true, false], `${hi} steps is what it costs`);
  }
});

test("what is asked beside the tree has a budget of its own, spent at once for what is known and later for what isn't, and a spent one throws, never answers", () => {
  const { parseIgnore, ignoring } = ignore();
  const rules = parseIgnore("*a?b*\nkeep.txt\n");
  const tree = ["docs/x.md", "docs/keep.txt"];
  const over = () => new Error("over");
  assert.throws(() => ignoring(rules, { tree, beside: [`docs/${LONG}`], besideSteps: 200, over }), /over/);
  const ask = ignoring(rules, { tree, beside: ["docs/y.md"], besideSteps: 200, over });
  assert.throws(() => ask(`docs/${LONG}`, false), /over/);
  assert.throws(() => ask(`docs/${LONG}`, false), /over/, "and again: no answer was kept for it");
  // Every answer about the tree stands.
  assert.deepEqual(tree.map((p) => ask(p, false)), [false, true]);
});

test("one name longer than the budget stops inside its own comparison", () => {
  const { parseIgnore, ignoring } = ignore();
  const rules = parseIgnore(`*${"a".repeat(1_000_000)}b*\n`);
  const started = performance.now();
  assert.throws(() => ignoring(rules, { tree: ["a".repeat(2_000_000)], steps: 6_000_000 }), /too many steps/);
  assert.ok(performance.now() - started < 15_000);
});

test("a large repository of short paths passes with room to spare: 100,000 of about 30 characters under 300 ordinary patterns in a third of the budget", () => {
  const { parseIgnore, ignoring, IGNORE_MAX_STEPS } = ignore();
  const words = ["src", "docs", "lib", "app", "guides", "img", "test", "api", "core", "util"];
  const lines = ["node_modules/", "dist/", ".DS_Store", "*.log", "*.tmp", "/coverage", "**/__pycache__/", "docs/private/**", "!docs/private/README.md", "*.py[cod]", "[Bb]in/", ".env.*", "!.env.example"];
  for (let i = 0; lines.length < 300; i++) lines.push(`*.ext${i}`, `tmp-${i}/`, `/${words[i % 10]}/gen${i}/*.js`, `cache-${i}-*`, `**/fix${i}/*.snap`, `file${i}.txt`);
  const tree = Array.from({ length: 100_000 }, (_, i) => `${words[i % 10]}/${words[Math.floor(i / 10) % 10]}${Math.floor(i / 1000)}/${words[Math.floor(i / 7) % 10]}/page-${i}.${["md", "html", "png", "ts", "log"][i % 5]}`);
  const ask = ignoring(parseIgnore(lines.slice(0, 300).join("\n")), { tree, steps: Math.floor(IGNORE_MAX_STEPS / 3) });
  assert.equal(tree.filter((p) => ask(p, false)).length, 20_000, "the logs");
});

test("patterns looked up by name or path decide in the file's order with those that are tried", () => {
  const { parseIgnore, ignores } = ignore();
  const says = (lines, path, dir = false) => ignores(parseIgnore(lines.join("\n")), path, dir);
  assert.equal(says(["*.md", "!keep.md"], "a/keep.md"), false);
  assert.equal(says(["!keep.md", "*.md"], "a/keep.md"), true);
  assert.equal(says(["keep.md", "!/a/keep.md"], "a/keep.md"), false);
  assert.equal(says(["!/a/keep.md", "keep.md"], "a/keep.md"), true);
  // A later line for a directory says nothing of a file, so the earlier one for either still decides.
  assert.equal(says(["keep", "!keep/"], "a/keep"), true);
  assert.equal(says(["keep", "!keep/"], "a/keep", true), false);
});
