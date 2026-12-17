// SPDX-License-Identifier: Apache-2.0
// The words of a commit Bikeshed sends: its subject, its body naming each person, and whether the branch writes conventional subjects (SPEC §27).

const { test } = require("node:test");
const assert = require("node:assert/strict");

/** Required when a test runs, so a missing module fails these tests and not the whole run. */
const message = () => require("../lib/lib/github/message.js");

test("one change names it: Add, Update, Remove, or Move from where to where", () => {
  const { commitSubject } = message();
  const base = { docs: [], where: "docs", prefix: false };
  assert.equal(commitSubject({ ...base, changes: [{ path: "docs/a.md", kind: "add" }] }), "Add docs/a.md");
  assert.equal(commitSubject({ ...base, changes: [{ path: "docs/a.md", kind: "update" }] }), "Update docs/a.md");
  assert.equal(commitSubject({ ...base, changes: [{ path: "docs/a.md", kind: "remove" }] }), "Remove docs/a.md");
  assert.equal(commitSubject({ ...base, changes: [{ path: "docs/b/a.md", kind: "move", from: "docs/a.md" }] }), "Move docs/a.md to docs/b/a.md");
});

test("several changes count the files and say where; a note for one document's update is the subject instead", () => {
  const { commitSubject } = message();
  const changes = [{ path: "docs/a.md", kind: "add" }, { path: "docs/b.md", kind: "update" }, { path: "docs/c/x.md", kind: "move", from: "docs/x.md" }];
  assert.equal(commitSubject({ changes, docs: [], where: "docs", prefix: false }), "Update 3 files in docs");
  assert.equal(commitSubject({ changes, docs: [], where: "the repository", prefix: false }), "Update 3 files in the repository");
  assert.equal(commitSubject({ changes: changes.slice(0, 1), docs: [], where: "docs", prefix: false, note: "Tighten the intro" }), "Tighten the intro");
  assert.equal(commitSubject({ changes, docs: [], where: "docs", prefix: false, note: "Tighten the intro" }), "Tighten the intro");
});

test("the docs: prefix goes in front, and a subject is cut to 72 characters with an ellipsis, never through a character", () => {
  const { commitSubject, SUBJECT_MAX } = message();
  assert.equal(SUBJECT_MAX, 72);
  assert.equal(commitSubject({ changes: [{ path: "docs/a.md", kind: "add" }], docs: [], where: "docs", prefix: true }), "docs: Add docs/a.md");
  const long = `docs/${"handbook/".repeat(10)}a.md`;
  const cut = commitSubject({ changes: [{ path: long, kind: "update" }], docs: [], where: "docs", prefix: true });
  assert.equal(Array.from(cut).length, 72);
  assert.ok(cut.startsWith("docs: Update docs/handbook/"));
  assert.ok(cut.endsWith("…"));
  // Characters, not UTF-16 units: an astral character is never split.
  const note = "📘".repeat(80);
  const astral = commitSubject({ changes: [{ path: "docs/a.md", kind: "update" }], docs: [], where: "docs", prefix: false, note });
  assert.equal(Array.from(astral).length, 72);
  assert.equal(astral, `${"📘".repeat(71)}…`);
  // Exactly 72 is kept whole.
  const exact = "x".repeat(72);
  assert.equal(commitSubject({ changes: [], docs: [], where: "docs", prefix: false, note: exact }), exact);
});

test("nothing a person writes acts on GitHub: no issue closed or linked, nobody mentioned, no check skipped, and every word still there", () => {
  const { commitMessage, commitSubject, inert } = message();
  const note = (text) => commitSubject({ changes: [], docs: [], where: "docs", prefix: false, note: text });
  // What GitHub and the build services that read its commits look for. Each is the docs' own spelling.
  const ISSUE = /#\d|\bGH-\d|\/(?:issues|pull|pulls|discussions)\/\d/i;
  const MENTION = /(?:^|[^A-Za-z0-9])@[A-Za-z0-9]/;
  const SKIP = /\[(?:skip ci|ci skip|no ci|skip actions|actions skip|skip netlify|vercel skip|CF-Pages-Skip|skip-ci)\]|skip-checks:|\*\*\*NO_CI\*\*\*/i;
  for (const text of [
    "Closes #12", "FIXES: #12", "resolves octo-org/octo-repo#100", "see GH-26", "fixes gh-26", "closes https://github.com/o/r/issues/12", "https://github.com/o/r/pull/7",
    "thanks @octocat", "@acme/writers please read", "(@octocat)",
    "Tidy [skip ci]", "[ci skip] tidy", "[no ci]", "[Skip Actions]", "[actions skip]", "[skip netlify]", "[vercel skip]", "[CF-Pages-Skip]", "[skip-ci]", "skip-checks: true", "***NO_CI***",
  ]) {
    assert.ok([ISSUE, MENTION, SKIP].some((r) => r.test(text)), `${text} acts as written, or this proves nothing`);
    const made = note(text);
    for (const r of [ISSUE, MENTION, SKIP]) assert.doesNotMatch(made, r, text);
    assert.equal(made.replaceAll("\u200b", ""), text, "and reads the same");
  }
  // In a path, a folder's name and a person's, too: the body's lines are read as the subject is.
  const text = commitMessage({
    changes: [{ path: "docs/Closes #12.md", kind: "add" }],
    docs: [{ path: "docs/Closes #12.md", what: "moved from docs/@octocat.md", by: "Fixes #9", addedTo: "Plans [skip ci]" }],
    where: "docs", prefix: true,
  });
  for (const r of [ISSUE, MENTION, SKIP]) assert.doesNotMatch(text, r);
  assert.equal(text.replaceAll("\u200b", ""), "docs: Add docs/Closes #12.md\n\n- docs/Closes #12.md: moved from docs/@octocat.md (added to Plans [skip ci] by Fixes #9)");
  // Anything else is untouched, an address's @ included, and doing it twice adds nothing.
  for (const plain of ["Tighten the intro", "C# notes", "issue #twelve", "write to a@b.example", "[draft] plan", "Skip the queue", "docs/issues/index.md", "docs/issues/12.md", "release 2.0 #notes"]) assert.equal(inert(plain), plain);
  assert.equal(inert(inert("Closes #12 @octocat [skip ci]")), inert("Closes #12 @octocat [skip ci]"));
});

test("a subject made inert is still at most 72 characters, and the cut brings nothing back", () => {
  const { commitSubject } = message();
  const made = commitSubject({ changes: [], docs: [], where: "docs", prefix: true, note: "#1 ".repeat(60) });
  assert.equal(Array.from(made).length, 72);
  assert.doesNotMatch(made, /#\d/);
});

test("the body has one line per document, in path order, naming who did it", () => {
  const { commitMessage } = message();
  const text = commitMessage({
    changes: [{ path: "docs/b.md", kind: "update" }, { path: "ben/n.md", kind: "add" }],
    docs: [
      { path: "docs/b.md", what: "updated", by: "Ana K" },
      { path: "ben/n.md", what: "added", by: "Ben S" },
    ],
    where: "the repository",
    prefix: false,
  });
  assert.equal(text, "Update 2 files in the repository\n\n- ben/n.md: added by Ben S\n- docs/b.md: updated by Ana K");
});

test("a line or a subject shows a control character in a path as an escape, so nothing in the message is invisible", () => {
  const { commitMessage } = message();
  const text = commitMessage({ changes: [{ path: "docs/a\nb.md", kind: "add" }], docs: [{ path: "docs/a\nb.md", what: "added", by: "Ana K" }], where: "docs", prefix: false });
  assert.equal(text, "Add docs/a\\u{A}b.md\n\n- docs/a\\u{A}b.md: added by Ana K");
});

test("a display name is a person's chosen words, cleaned; one that could be an address, or none, is someone in Bikeshed", () => {
  const { displayName, SOMEONE } = message();
  assert.equal(SOMEONE, "someone in Bikeshed");
  assert.equal(displayName("Ana K"), "Ana K");
  assert.equal(displayName("  Ana\n\tK  "), "Ana K");
  assert.equal(displayName("ana@example.com"), SOMEONE);
  assert.equal(displayName(""), SOMEONE);
  assert.equal(displayName("\u0000\u0007"), SOMEONE);
  assert.equal(displayName(undefined), SOMEONE);
  assert.equal(displayName(42), SOMEONE);
  assert.equal(Array.from(displayName("W".repeat(90))).length, 40, "no longer than a profile may hold");
});

test("a branch writes conventional subjects when at least 60% of them have a type: 18 of 30 is, 15 of 30 is not", () => {
  const { usesConventional, isConventionalSubject } = message();
  for (const s of ["feat: x", "fix(api): y", "chore!: z", "refactor(a b)!: w"]) assert.ok(isConventionalSubject(s), s);
  for (const s of ["Fix: x", "feat:x", "feat x", "Update docs/a.md", "feat(: x", "1fix: x"]) assert.ok(!isConventionalSubject(s), s);
  const of = (yes, no) => [...Array(yes).fill("feat: a"), ...Array(no).fill("Update a")];
  assert.equal(usesConventional(of(18, 12)), true);
  assert.equal(usesConventional(of(15, 15)), false);
  assert.equal(usesConventional(of(3, 2)), true, "fewer than thirty: a share of what there is");
  assert.equal(usesConventional([]), false);
});

test("changes come from writes: a delete a move pairs with is part of the move, and the rest are add, update or remove", () => {
  const { changesOf } = message();
  const writes = [
    { repoPath: "docs/a.md", gitSha: null, owners: ["d1"] },
    { repoPath: "docs/b/a.md", gitSha: "1".repeat(40), from: "docs/a.md", owners: ["d1"] },
    { repoPath: "docs/c.md", gitSha: "2".repeat(40), owners: ["d2"] },
    { repoPath: "docs/d.md", gitSha: "3".repeat(40), owners: ["d3"] },
    { repoPath: "docs/e.md", gitSha: null, owners: ["d4"] },
  ];
  assert.deepEqual(changesOf(writes, (p) => p === "docs/a.md" || p === "docs/d.md" || p === "docs/e.md"), [
    { path: "docs/b/a.md", kind: "move", from: "docs/a.md" },
    { path: "docs/c.md", kind: "add" },
    { path: "docs/d.md", kind: "update" },
    { path: "docs/e.md", kind: "remove" },
  ]);
});

test("a line about a placed document says which folder it was added to, and names only who added it", () => {
  const { commitMessage } = message();
  const text = commitMessage({
    changes: [{ path: "docs/Guides/t.md", kind: "update" }, { path: "docs/a.md", kind: "add" }],
    docs: [
      { path: "docs/Guides/t.md", what: "updated", by: "Dana R", addedTo: "Guides" },
      { path: "docs/a.md", what: "added", by: "Ana K" },
    ],
    where: "docs",
    prefix: false,
  });
  assert.equal(text, "Update 2 files in docs\n\n- docs/Guides/t.md: updated (added to Guides by Dana R)\n- docs/a.md: added by Ana K");
  // Where it moved from, and the folder synced, too: a line break in either would start a line of its own, a trailer naming anybody.
  const moved = commitMessage({ changes: [{ path: "a.md", kind: "add" }, { path: "b.md", kind: "add" }], docs: [{ path: "a.md", what: "moved from b\n\nCo-authored-by: X <x@y.example>\nc.md", by: "Ana K" }], where: "do\ncs", prefix: false });
  assert.equal(moved, "Update 2 files in do\\u{A}cs\n\n- a.md: moved from b\\u{A}\\u{A}Co-authored-by: X <x@y.example>\\u{A}c.md by Ana K");
  // A folder's name is shown as a path is: a control character spelled out, never raw in git.
  const odd = commitMessage({ changes: [], docs: [{ path: "x.md", what: "removed", by: "Dana R", addedTo: "Gu\u0007ides" }], where: "docs", prefix: false, note: "n" });
  assert.equal(odd, "n\n\n- x.md: removed (added to Gu\\u{7}ides by Dana R)");
});
