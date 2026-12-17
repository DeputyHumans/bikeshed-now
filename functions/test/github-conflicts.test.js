// SPDX-License-Identifier: Apache-2.0
// A conflict's pull request: its record, its branch's name, and every word it says on GitHub (SPEC §27).

const { test } = require("node:test");
const assert = require("node:assert/strict");

/** Required when a test runs, so a missing module fails the tests that use it and not the whole file. */
const lib = () => require("../lib/lib/github/conflicts.js");

test("refSafe: spaces, controls and what git refuses in a ref become hyphens, runs of them one", () => {
  const { refSafe } = lib();
  assert.equal(refSafe("Quarterly plan"), "Quarterly-plan");
  assert.equal(refSafe("a  b\tc\nd"), "a-b-c-d");
  assert.equal(refSafe("what? *now* [draft] ~1 ^2 a:b c\\d"), "what-now-draft-1-2-a-b-c-d");
  assert.equal(refSafe("x\u007fy\u0085z"), "x-y-z", "every control character, C1 included");
  assert.equal(refSafe("a---b"), "a-b");
});

test("refSafe: .. is one dot, and no leading or trailing -, . or /, nor a trailing .lock", () => {
  const { refSafe } = lib();
  assert.equal(refSafe("v1..2"), "v1.2");
  assert.equal(refSafe("a....b"), "a.b");
  assert.equal(refSafe(".hidden"), "hidden");
  assert.equal(refSafe("-x-"), "x");
  assert.equal(refSafe("/x/"), "x");
  assert.equal(refSafe("notes.lock"), "notes");
  assert.equal(refSafe("notes.lock.lock"), "notes");
  assert.equal(refSafe("notes-.lock"), "notes");
  assert.equal(refSafe("a.lockb"), "a.lockb", "only a trailing .lock");
});

test("refSafe: every rule git's check-ref-format has for one part of a ref, each met", () => {
  const { refSafe } = lib();
  // `@{` never, and `@` alone is no name.
  assert.equal(refSafe("notes@{draft}"), "notes-draft}");
  assert.equal(refSafe("a@{1}@{2}"), "a-1}-2}");
  assert.equal(refSafe("mail@example"), "mail@example", "an @ with no { after it is kept");
  assert.equal(refSafe("@"), "document");
  assert.equal(refSafe(" @ "), "document");
  assert.equal(refSafe("@{"), "document");
  // No slash: the stem is one part, so no //, and no part that starts with a dot or ends with .lock.
  assert.equal(refSafe("a//b"), "a-b");
  assert.equal(refSafe("a/.b"), "a-.b");
  assert.equal(refSafe("a.lock/b"), "a.lock-b");
  // No .., no control character, no space, none of ~ ^ : ? * [ \\, no leading or trailing / or ., no trailing .lock.
  assert.equal(refSafe("a..b"), "a.b");
  assert.equal(refSafe("a\u0000b\u001fc\u007fd"), "a-b-c-d");
  assert.equal(refSafe("a b"), "a-b");
  for (const c of ["~", "^", ":", "?", "*", "[", "\\"]) assert.equal(refSafe(`a${c}b`), "a-b", `${c} is no part of a ref`);
  assert.equal(refSafe("/a/"), "a");
  assert.equal(refSafe(".a."), "a");
  assert.equal(refSafe("a.lock"), "a");
  // What each gives is a part git takes, every rule at once.
  const ok = (s) => !/\.\.|@\{|\/|[\x00-\x20\x7f~^:?*[\\]/.test(s) && !/^[.-]|[.-]$/.test(s) && !s.endsWith(".lock") && s !== "@" && s !== "";
  for (const name of ["notes@{draft}", "@", "a//b", "a/.b", ".x.lock", "-@{-", "x@{.lock", "@{@{", "a/@{/b"]) assert.ok(ok(refSafe(name)), `${name} → ${refSafe(name)}`);
});

test("refSafe: non-Latin letters are kept, as NFC; 100 bytes at most, never cut inside a character; nothing left is document", () => {
  const { refSafe } = lib();
  assert.equal(refSafe("Отчёт за год"), "Отчёт-за-год");
  assert.equal(refSafe("計画"), "計画");
  assert.equal(refSafe("café"), "café", "NFC");
  const long = "я".repeat(80);
  const cut = refSafe(long);
  assert.equal(Buffer.byteLength(cut), 100);
  assert.equal(cut, "я".repeat(50));
  const odd = "a" + "я".repeat(60);
  assert.equal(Buffer.byteLength(refSafe(odd)), 99, "a two-byte letter that would pass 100 is left out whole");
  assert.equal(refSafe("x".repeat(99) + "-y"), "x".repeat(99), "a cut that ends in a hyphen loses it");
  assert.equal(refSafe(""), "document");
  assert.equal(refSafe("..."), "document");
  assert.equal(refSafe("~^:?*[]"), "document");
  assert.equal(refSafe(".lock"), "lock", "a leading dot goes first, and lock alone is a name");
});

test("branchName: bikeshed/ and the stem, then -2, -3… past a name in use, up to -20, and none after", () => {
  const { branchName } = lib();
  assert.equal(branchName("plan", new Set()), "bikeshed/plan");
  assert.equal(branchName("Quarterly plan", new Set(["bikeshed/other"])), "bikeshed/Quarterly-plan");
  assert.equal(branchName("plan", new Set(["bikeshed/plan"])), "bikeshed/plan-2");
  assert.equal(branchName("plan", new Set(["bikeshed/plan", "bikeshed/plan-2"])), "bikeshed/plan-3");
  const all = new Set(["bikeshed/plan", ...Array.from({ length: 19 }, (_, i) => `bikeshed/plan-${i + 2}`)]);
  assert.equal(branchName("plan", all), null, "past -20 the document waits");
  all.delete("bikeshed/plan-20");
  assert.equal(branchName("plan", all), "bikeshed/plan-20");
});

test("the pull request's words: its title, prefixed where the branch writes conventional subjects, and each body", () => {
  const { pullTitle, pullBody, closingComment } = lib();
  assert.equal(pullTitle("plan.md", false), "Bikeshed's copy of plan.md");
  assert.equal(pullTitle("plan.md", true), "docs: Bikeshed's copy of plan.md");
  assert.equal(
    pullBody({ fileName: "plan.md", branch: "main", kind: "changed", draft: false }),
    [
      "`plan.md` changed in Bikeshed and on `main` since the two last agreed, so Bikeshed put its copy here instead of over yours.",
      "",
      "- **Merge** to keep Bikeshed's changes. Resolve any conflicts here first: what you merge becomes the next version in Bikeshed.",
      "- **Close** to keep the copy on `main`. It becomes the next version in Bikeshed.",
      "",
      "Both copies stay in the history either way. New versions made in Bikeshed while this is open are added here.",
    ].join("\n"),
  );
  assert.match(
    pullBody({ fileName: "plan.md", branch: "main", kind: "changed", draft: true }),
    /- \*\*Close\*\* to keep the copy on `main`\. It becomes the next version in Bikeshed, and the edits it carries that weren't yet published in Bikeshed are dropped\.\n/,
  );
  assert.equal(
    pullBody({ fileName: "plan.md", branch: "main", kind: "taken", draft: true }),
    [
      "`plan.md` is new in Bikeshed, and `main` has a file of the same name, so Bikeshed put its copy here instead of over it.",
      "",
      "- **Merge** to make Bikeshed's copy the file. What you merge becomes the next version in Bikeshed.",
      "- **Close** to keep the file on `main`. It becomes the document's next version in Bikeshed.",
      "",
      "To keep both, rename the file on `main`, then close this.",
    ].join("\n"),
  );
  assert.equal(closingComment("plan.md", "trash", "main"), "Bikeshed closed this: `plan.md` is in the Trash in Bikeshed.");
  assert.equal(closingComment("plan.md", "stopped", "main"), "Bikeshed closed this: `plan.md` no longer syncs with `main`.");
});

test("a taken pull request of a directory says the folder there differs: merging makes Bikeshed's copy the folder, deleting what this deletes, and closing keeps GitHub's (ruling 5a-R33)", () => {
  const { pullBody } = lib();
  assert.equal(
    pullBody({ fileName: "guide.md", branch: "main", kind: "taken", draft: false, folder: "docs/guide" }),
    [
      "`guide.md` is new in Bikeshed, and `main` already has a folder with its name, `docs/guide`, holding different files, so Bikeshed put its copy here instead of over that folder.",
      "",
      "- **Merge** to make Bikeshed's copy that folder. The files this pull request deletes are deleted from it. What you merge becomes the next version in Bikeshed.",
      "- **Close** to keep the folder on `main` as it is. It becomes the document's next version in Bikeshed.",
      "",
      "To keep both, rename the folder on `main`, then close this.",
    ].join("\n"),
  );
  assert.doesNotMatch(pullBody({ fileName: "guide.md", branch: "main", kind: "taken", draft: false, folder: "docs/guide" }), /a file of the same name/);
  // A `changed` one says nothing of a file or a folder there, so it reads the same for a directory.
  assert.equal(
    pullBody({ fileName: "guide.md", branch: "main", kind: "changed", draft: false, folder: "docs/guide" }),
    pullBody({ fileName: "guide.md", branch: "main", kind: "changed", draft: false }),
  );
});

test("a file or a branch named in the pull request's Markdown is a code span: no mention, no link, and a backtick in it never ends the span (CommonMark 6.1)", () => {
  const { pullBody, closingComment, codeSpan } = lib();
  // A name GitHub would read as a mention, or as a link, says only itself.
  assert.match(pullBody({ fileName: "@octocat-notes.md", branch: "main", kind: "changed", draft: false }), /^`@\u200boctocat-notes\.md` changed in Bikeshed/);
  assert.equal(closingComment("@octocat-notes.md", "trash", "main"), "Bikeshed closed this: `@\u200boctocat-notes.md` is in the Trash in Bikeshed.");
  assert.match(pullBody({ fileName: "[x](y).md", branch: "main", kind: "taken", draft: false }), /^`\[x\]\(y\)\.md` is new in Bikeshed/);
  assert.equal(closingComment("[x](y).md", "stopped", "release/@team"), "Bikeshed closed this: `[x](y).md` no longer syncs with `release/@\u200bteam`.");
  // A backtick inside: a longer fence than any run in the name; at either end, a space inside the fence too, which a reader drops.
  assert.equal(codeSpan("a`b.md"), "``a`b.md``");
  assert.equal(codeSpan("a``b.md"), "```a``b.md```");
  assert.equal(codeSpan("`a.md"), "`` `a.md ``");
  assert.equal(codeSpan("a.md`"), "`` a.md` ``");
  assert.equal(codeSpan("plain.md"), "`plain.md`");
  // A name that starts and ends with a space keeps both: a reader drops one of each, so one more goes on.
  assert.equal(codeSpan(" a.md "), "`  a.md  `");
  assert.equal(closingComment("a`b.md", "stopped", "main"), "Bikeshed closed this: ``a`b.md`` no longer syncs with `main`.");
});

test("a squash merge writes the pull request's title and body as a commit, where a code span is nothing: neither closes an issue, mentions anybody or skips a check", () => {
  const { pullTitle, pullBody, branchName } = lib();
  for (const fileName of ["Closes #12.md", "fixes GH-12.md", "@octocat.md", "Plan [skip ci].md"]) {
    for (const text of [pullTitle(fileName, false), pullTitle(fileName, true), ...["changed", "taken"].map((kind) => pullBody({ fileName, branch: "main", kind, draft: true, folder: fileName }))]) {
      assert.doesNotMatch(text, /#\d|\bGH-\d|(?:^|[^A-Za-z0-9])@[A-Za-z0-9]|\[skip ci\]/i, text);
      assert.ok(text.replaceAll("\u200b", "").includes(fileName), "and every word of the name is there");
    }
  }
  // A merge commit's subject names the branch, where nothing invisible belongs: the mark goes.
  assert.equal(branchName("Closes #12", new Set()), "bikeshed/Closes-12");
  assert.equal(branchName("@octocat notes", new Set()), "bikeshed/octocat-notes");
  assert.equal(branchName("C# notes", new Set()), "bikeshed/C#-notes");
});

test("a record's pr is read as written, anything else dropped; one seen closed is no longer carried", () => {
  const { pullRecordOf, openPull, pullRefusedLately, pullKey } = lib();
  const A = "a".repeat(40);
  const B = "b".repeat(40);
  const pr = { branch: "bikeshed/plan", base: A, kind: "changed", number: 3, head: B, paths: { "docs/plan.md": B, bad: "x" }, carried: { version: "v2", draft: "docs/d/drafts/u" }, at: 5 };
  assert.deepEqual(pullRecordOf(pr), { ...pr, paths: { "docs/plan.md": B } });
  assert.equal(pullRecordOf({ ...pr, branch: "main" }), undefined, "only a bikeshed/ branch");
  assert.equal(pullRecordOf({ ...pr, base: "x" }), undefined);
  assert.equal(pullRecordOf({ ...pr, kind: "both" }), undefined);
  assert.deepEqual(Object.keys(pullRecordOf({ ...pr, number: 0, head: "x" })).sort(), ["at", "base", "branch", "carried", "kind", "paths"]);
  assert.equal(openPull(pullRecordOf(pr)), true);
  assert.equal(openPull(pullRecordOf({ ...pr, closed: { merged: true, at: 1, bot: false } })), false);
  assert.equal(openPull(undefined), false);
  assert.equal(pullKey("d1"), "pull:d1");
  assert.equal(pullRefusedLately({ unreadable: { "pull:d1": 1000 } }, "d1", 1000 + 59 * 60 * 1000), true);
  assert.equal(pullRefusedLately({ unreadable: { "pull:d1": 1000 } }, "d1", 1000 + 60 * 60 * 1000), false, "an hour on, it is asked again");
  assert.equal(pullRefusedLately({ unreadable: { "pull:d2": 1000 } }, "d1", 1000), false);
  assert.equal(pullRefusedLately({}, "d1", 1000), false);
});

test("samePull: one definition of a record's pull request unchanged, as far as it has gone, for every write of `pr` (ruling 5a-R29)", () => {
  const { samePull } = lib();
  const sha = (c) => c.repeat(40);
  const pr = { branch: "bikeshed/plan", base: sha("a"), kind: "changed", number: 3, head: sha("b"), next: sha("c"), closed: { merged: false, at: 5, bot: false }, closing: true, at: 1 };
  assert.equal(samePull(pr, { ...pr }), true);
  // What it owes and what it carried move only with one of the fields compared.
  assert.equal(samePull(pr, { ...pr, owed: ["label"], carried: { version: "v9" }, paths: {}, at: 2 }), true);
  for (const [field, value] of [["branch", "bikeshed/other"], ["base", sha("d")], ["kind", "taken"], ["number", 4], ["head", sha("e")], ["next", undefined], ["closed", undefined], ["closed", { merged: false, at: 6, bot: false }], ["closing", undefined]]) {
    assert.equal(samePull(pr, { ...pr, [field]: value }), false, `${field} differs`);
  }
  assert.equal(samePull(undefined, undefined), true);
  assert.equal(samePull(pr, undefined), false);
});

test("currentDraftOf: the draft a working copy holds is one of the version the document is at now, by its prefix (ruling 5a-R29)", () => {
  const { currentDraftOf } = lib();
  assert.equal(currentDraftOf({ currentVersion: "v2", draft: { baseVersion: "v2", storagePrefix: "docs/d/drafts/x" } }), "docs/d/drafts/x");
  assert.equal(currentDraftOf({ currentVersion: "v2", draft: { baseVersion: "v1", storagePrefix: "docs/d/drafts/x" } }), undefined, "a draft of an older version");
  assert.equal(currentDraftOf({ currentVersion: "v2", draft: { baseVersion: "v2", storagePrefix: "" } }), undefined);
  assert.equal(currentDraftOf({ currentVersion: "v2", draft: null }), undefined);
  assert.equal(currentDraftOf({ currentVersion: "v2" }), undefined);
});

test("closerOf: a bot only by a closer kept for this close; none kept is a person's once its webhook could have come", () => {
  const { closerOf, CLOSE_GRACE_MS } = lib();
  const pull = { number: 7, closedAt: 1_000_000 };
  const now = pull.closedAt + CLOSE_GRACE_MS + 1;
  assert.equal(closerOf({ 7: { login: "stale[bot]", bot: true, at: pull.closedAt } }, pull, pull.closedAt + 1), "bot");
  assert.equal(closerOf({ 7: { login: "dana-k", bot: false, at: pull.closedAt } }, pull, pull.closedAt + 1), "person");
  // One kept from an earlier close says nothing of this one.
  assert.equal(closerOf({ 7: { login: "stale[bot]", bot: true, at: pull.closedAt - 1 } }, pull, now), "person");
  assert.equal(closerOf({ 7: { login: "stale[bot]", bot: true, at: pull.closedAt - 1 } }, pull, pull.closedAt + 1), "unknown");
  // None kept: its webhook may be on its way, then missed.
  assert.equal(closerOf(undefined, pull, pull.closedAt + CLOSE_GRACE_MS - 1), "unknown");
  assert.equal(closerOf({}, pull, now), "person");
  assert.equal(closerOf({ 8: { login: "stale[bot]", bot: true, at: pull.closedAt } }, pull, now), "person", "another pull request's closer");
  // GitHub saying no time: a kept closer counts, and none kept is a person's.
  assert.equal(closerOf({ 7: { login: "stale[bot]", bot: true, at: 1 } }, { number: 7, closedAt: null }, now), "bot");
  assert.equal(closerOf(undefined, { number: 7, closedAt: null }, now), "person");
});

test("a record's close mark is for the close GitHub reports now only when merged, time and merged head all agree; a mark made from it always is", () => {
  const { closedMark, markedFor } = lib();
  const H1 = "a".repeat(40);
  const H2 = "b".repeat(40);
  const merged = { merged: true, headSha: H1, closedAt: 2000 };
  const mark = closedMark(merged, 9999);
  assert.deepEqual(mark, { merged: true, at: 2000, bot: false, head: H1 });
  assert.equal(markedFor(mark, merged), true);
  assert.equal(markedFor(undefined, merged), false, "no mark");
  assert.equal(markedFor({ merged: false, at: 2000, bot: false }, merged), false, "marked closed, now merged");
  assert.equal(markedFor({ ...mark, at: 1000 }, merged), false, "closed again at another time");
  assert.equal(markedFor({ ...mark, head: H2 }, merged), false, "merged at another head");
  // GitHub giving no time or no head: the mark is judged by what it does give, and a mark made then stands for now.
  assert.equal(markedFor({ ...mark, at: 1000 }, { ...merged, closedAt: null }), true);
  assert.equal(markedFor({ merged: true, at: 2000, bot: false }, { ...merged, headSha: "" }), true);
  assert.deepEqual(closedMark({ merged: false, headSha: H1, closedAt: null }, 9999), { merged: false, at: 9999, bot: false });
});
