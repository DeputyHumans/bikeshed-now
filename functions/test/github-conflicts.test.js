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
      "plan.md changed in Bikeshed and on main since the two last agreed, so Bikeshed put its copy here instead of over yours.",
      "",
      "- **Merge** to keep Bikeshed's changes. Resolve any conflicts here first: what you merge becomes the next version in Bikeshed.",
      "- **Close** to keep the copy on main. It becomes the next version in Bikeshed.",
      "",
      "Both copies stay in the history either way. New versions made in Bikeshed while this is open are added here.",
    ].join("\n"),
  );
  assert.match(
    pullBody({ fileName: "plan.md", branch: "main", kind: "changed", draft: true }),
    /- \*\*Close\*\* to keep the copy on main\. It becomes the next version in Bikeshed, and the edits not yet published there that this carries are dropped\.\n/,
  );
  assert.equal(
    pullBody({ fileName: "plan.md", branch: "main", kind: "taken", draft: true }),
    [
      "plan.md is new in Bikeshed, and main has a file of the same name, so Bikeshed put its copy here instead of over it.",
      "",
      "- **Merge** to make Bikeshed's copy the file. What you merge becomes the next version in Bikeshed.",
      "- **Close** to keep the file on main. It becomes the document's next version in Bikeshed.",
      "",
      "To keep both, rename the file on main, then close this.",
    ].join("\n"),
  );
  assert.equal(closingComment("plan.md", "trash", "main"), "Bikeshed closed this: plan.md is in the Trash in Bikeshed.");
  assert.equal(closingComment("plan.md", "stopped", "main"), "Bikeshed closed this: plan.md no longer syncs with main.");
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
