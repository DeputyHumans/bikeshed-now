// SPDX-License-Identifier: Apache-2.0
// The pulls step: each conflict a loop planned, carried in a pull request of Bikeshed's on a branch of its own (SPEC §27).

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const { useWorldEnv, world, md, gitSha, CONN, MIN, README } = require("./github-world.js");
const { UNAGREED } = require("../lib/lib/github/inbound.js");

useWorldEnv();

/** A Markdown document with a second file, so it is a directory on GitHub. */
const deck = (page, other) => ({ files: { "index.md": page, "index.html": `<p>${page}</p>`, ...other }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });

/** What a document's marker says, with its pull request's number. */
const said = (w, id) => {
  const s = w.doc(id).sync ?? {};
  return { state: s.state, reason: s.reason, path: s.path, ...(s.detail ? { detail: s.detail } : {}), ...(s.pr !== undefined ? { pr: s.pr } : {}) };
};
/** Every branch Bikeshed could have made. */
const ours = (w) => Object.keys(w.gh.state.branches[101]).filter((b) => b.startsWith("bikeshed/")).sort();
const pulls = (w) => w.gh.state.pulls[101] ?? [];
/** The commits on a branch above `base`, newest first. */
function above(w, branch, base) {
  const out = [];
  for (let sha = w.gh.state.branches[101][branch]?.sha; sha && sha !== base; sha = w.gh.state.commits[`101:${sha}`]?.parents[0]) out.push({ sha, ...w.gh.state.commits[`101:${sha}`] });
  return out;
}
/** The text of every file a commit's tree holds. */
const filesOf = (w, sha) => w.files(w.gh.state.commits[`101:${sha}`].tree);

/** Deck, sent as a directory; then GitHub edits its page, and Bikeshed publishes a version with another file in place of a.txt. */
async function bothSides(w) {
  w.publish("deck", "hb", { title: "Deck", ...deck("# Deck\n", { "a.txt": "A\n" }) });
  await w.pass();
  assert.deepEqual(said(w, "deck"), { state: "synced", reason: undefined, path: "docs/deck" });
  const agreed = w.item("deck").commit;
  w.push({ "docs/deck/index.md": "# Deck, edited on GitHub\n" });
  w.publish("deck", "hb", deck("# Deck, second\n", { "b.txt": "B\n" }));
  w.clock += MIN;
  return agreed;
}

/** A draft of a Markdown document's current version, as the editor saves one: its source and its rendering under a prefix of its own. */
function draft(w, id, markdown) {
  const storagePrefix = `docs/${id}/drafts/${randomBytes(8).toString("hex")}`;
  w.bucket.objects.set(`${storagePrefix}/index.md`, Buffer.from(markdown));
  w.bucket.objects.set(`${storagePrefix}/index.html`, Buffer.from(`<p>${markdown}</p>`));
  w.doc(id).draft = { baseVersion: w.doc(id).currentVersion, storagePrefix, entry: "index.html", sourceEntry: "index.md", bytes: markdown.length, updatedByEmail: "ana@example.com" };
  return storagePrefix;
}

/** The requests that make something on GitHub, as a pass sent them. */
const CONTENT = /^(POST|PATCH|DELETE) /;

test("a conflict opens one pull request from the record's commit, on bikeshed/<stem>, carrying the working copy and deleting what it gave up, labelled, with the owner's review asked", async () => {
  const w = world();
  const agreed = await bothSides(w);
  const githubHead = w.head().sha;
  const log = [];
  w.tap({ before: (req, path) => void log.push(`${req.method} ${path}`) });
  await w.pass({ sleep: async (ms) => void log.push(`sleep ${ms}`) });

  // GitHub's branch is never written over: the edit and the file Bikeshed gave up both stay.
  assert.equal(w.head().sha, githubHead, "no commit on the connected branch");
  assert.equal(w.files()["docs/deck/index.md"], "# Deck, edited on GitHub\n");
  assert.equal(w.files()["docs/deck/a.txt"], "A\n");

  assert.deepEqual(ours(w), ["bikeshed/deck"]);
  const [commit, ...more] = above(w, "bikeshed/deck", agreed);
  assert.equal(more.length, 0, "one commit on the branch");
  assert.deepEqual(commit.parents, [agreed], "it starts at the commit the record agrees");
  assert.equal(commit.message, "Bikeshed's copy of deck.md");
  assert.equal(commit.authorSent || commit.committerSent, false, "GitHub signs it as the App");
  assert.deepEqual(filesOf(w, commit.sha), { "README.md": README, "docs/deck/index.md": "# Deck, second\n", "docs/deck/b.txt": "B\n" }, "the working copy at the send's paths, a.txt deleted");

  const [pr, ...others] = pulls(w);
  assert.equal(others.length, 0);
  assert.deepEqual(
    { number: pr.number, state: pr.state, title: pr.title, head: pr.head, base: pr.base, labels: pr.labels, reviewers: pr.reviewers },
    { number: 1, state: "open", title: "Bikeshed's copy of deck.md", head: "bikeshed/deck", base: "main", labels: ["bikeshed"], reviewers: ["ana-gh"] },
  );
  assert.equal(
    pr.body,
    [
      "`deck.md` changed in Bikeshed and on `main` since the two last agreed, so Bikeshed put its copy here instead of over yours.",
      "",
      "- **Merge** to keep Bikeshed's changes. Resolve any conflicts here first: what you merge becomes the next version in Bikeshed.",
      "- **Close** to keep the copy on `main`. It becomes the next version in Bikeshed.",
      "",
      "Both copies stay in the history either way. New versions made in Bikeshed while this is open are added here.",
    ].join("\n"),
  );

  const rec = w.item("deck");
  assert.deepEqual(rec.paths, { "docs/deck/a.txt": gitSha("A\n"), "docs/deck/index.md": gitSha("# Deck\n") }, "what was agreed stays");
  assert.equal(rec.version, "v1");
  assert.deepEqual(
    { ...rec.pr, at: undefined },
    { branch: "bikeshed/deck", base: agreed, kind: "changed", number: 1, head: commit.sha, paths: { "docs/deck/b.txt": gitSha("B\n"), "docs/deck/index.md": gitSha("# Deck, second\n") }, carried: { version: "v2" }, at: undefined },
  );
  assert.deepEqual(said(w, "deck"), { state: "conflict", reason: "changed-on-github", path: "docs/deck", detail: ["docs/deck/index.md"], pr: 1 });
  // Where GitHub has it, by the one path that decides its words: a file it still has where it was.
  assert.deepEqual(w.mapping("hb").attention, [{ docId: "deck", state: "conflict", reason: "changed-on-github", path: "docs/deck", detail: ["docs/deck/index.md"], there: ["docs/deck/a.txt"], shape: "directory", pr: 1 }]);
  // The commit status counts it in pull requests.
  assert.deepEqual(w.gh.state.statuses[101][githubHead].map((x) => [x.state, x.description]), [["failure", "Bikeshed: 1 in pull requests"]]);

  // Every request that makes something waits its second after the last, and the lease is checked before each (pace, guard).
  const made = log.filter((l) => CONTENT.test(l) && !l.includes("/statuses/") && !l.includes("/access_tokens"));
  assert.deepEqual(made.map((l) => l.replace(/\/repositories\/101/, "")), [
    "POST /git/refs",
    "POST /git/trees",
    "POST /git/commits",
    "PATCH /git/refs/heads/bikeshed/deck",
    "POST /pulls",
    "POST /issues/1/labels",
    "POST /pulls/1/requested_reviewers",
  ]);
  for (let i = 1, last = log.indexOf(made[0]); i < made.length; i++) {
    const at = log.indexOf(made[i], last + 1);
    assert.ok(log.slice(last + 1, at).includes("sleep 1000"), `${made[i]} waited its second`);
    last = at;
  }

  // The next pass leaves it as it is: it isn't sent, and no second pull request opens.
  w.clock += MIN;
  await w.kick();
  assert.equal(w.head().sha, githubHead);
  assert.deepEqual([ours(w), pulls(w).length], [["bikeshed/deck"], 1]);
  assert.deepEqual(said(w, "deck"), { state: "conflict", reason: "changed-on-github", path: "docs/deck", detail: ["docs/deck/index.md"], pr: 1 });
});

test("a conflict counts in its folder's rollup, which the root's marker carries to the screens", async () => {
  const w = world();
  w.publish("plan", "guides", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  const { path } = w.doc("plan").sync;
  w.push({ [path]: "# Plan, edited on GitHub\n" });
  w.publish("plan", "guides", md("# Plan, second\n"));
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([said(w, "plan").state, said(w, "plan").pr], ["conflict", 1]);
  assert.deepEqual(w.mapping("hb").rollup, { count: 1, folders: { guides: 1 } });
  // What the folder's chip and its header read (app/src/workspace/sync.ts folderChips).
  assert.deepEqual(w.store.get("folders/hb").sync.attention, { count: 1, folders: { guides: 1 } });
});

test("a draft against GitHub's edit goes in a pull request: the draft laid over the version, which its body says closing drops", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  const agreed = w.item("plan").commit;
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  const prefix = draft(w, "plan", "# Plan, a draft\n");
  w.clock += MIN;
  await w.pass();
  const [commit] = above(w, "bikeshed/plan", agreed);
  assert.equal(filesOf(w, commit.sha)["docs/plan.md"], "# Plan, a draft\n");
  assert.equal(w.files()["docs/plan.md"], "# Plan, edited on GitHub\n");
  assert.match(pulls(w)[0].body, /It becomes the next version in Bikeshed, and the edits it carries that weren't yet published in Bikeshed are dropped\./);
  assert.deepEqual(w.item("plan").pr.carried, { version: "v1", draft: prefix });
  assert.deepEqual(said(w, "plan"), { state: "conflict", reason: "changed-on-github", path: "docs/plan.md", detail: ["docs/plan.md"], pr: 1 });
});

test("the branch is named from the document's file name as it is now, without its extension, after a rename in Bikeshed", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  const agreed = w.item("plan").commit;
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  // Renamed in Bikeshed, and a new version: its record still has it at plan.md.
  w.doc("plan").fileName = "roadmap.md";
  w.publish("plan", "hb", md("# Roadmap\n"));
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(ours(w), ["bikeshed/roadmap"]);
  const [commit] = above(w, "bikeshed/roadmap", agreed);
  const there = filesOf(w, commit.sha);
  assert.deepEqual([there["docs/roadmap.md"], there["docs/plan.md"]], ["# Roadmap\n", undefined], "carried where it goes now, the old name given up");
  assert.equal(pulls(w)[0].title, "Bikeshed's copy of roadmap.md");
});

test("the branch starts at the head when GitHub's head no longer descends from the record's commit", async () => {
  const w = world();
  await bothSides(w);
  // GitHub's history rewritten: the same files, on a commit that doesn't descend from what Bikeshed agreed.
  const h = w.head();
  const rewritten = "c".repeat(40);
  w.gh.state.commits[`101:${rewritten}`] = { message: "Rewritten", tree: h.tree, parents: [w.gh.state.commits[`101:${w.item("deck").commit}`].parents[0]] };
  w.gh.state.branches[101].main = { sha: rewritten, tree: h.tree };
  await w.pass();
  const [commit, ...more] = above(w, "bikeshed/deck", rewritten);
  assert.equal(more.length, 0);
  assert.deepEqual(commit.parents, [rewritten]);
  assert.equal(w.item("deck").pr.base, rewritten);
  assert.equal(filesOf(w, commit.sha)["docs/deck/index.md"], "# Deck, second\n");
  assert.equal(pulls(w).length, 1);
});

test("a directory document never sent whose folder GitHub holds a file more in: its pull request says merging makes Bikeshed's copy the folder there, deleting what it deletes, and so does the body asked again (ruling 5a-R33)", async () => {
  const w = world();
  const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0xff, 0xfe]);
  w.publish("guide", "hb", { title: "Guide", ...deck("# Guide\n", { "shot.png": PNG }) });
  w.push({ "docs/guide/index.md": "# Guide\n", "docs/guide/shot.png": PNG, "docs/guide/more.png": Buffer.concat([PNG, Buffer.from([2])]) });
  await w.pass();
  assert.deepEqual([w.item("guide").pr.kind, said(w, "guide").reason, said(w, "guide").pr], ["taken", "taken-on-github", 1]);
  const folderBody = () =>
    [
      "`guide.md` is new in Bikeshed, and `main` already has a folder with its name, `docs/guide`, holding different files, so Bikeshed put its copy here instead of over that folder.",
      "",
      "- **Merge** to make Bikeshed's copy that folder. The files this pull request deletes are deleted from it. What you merge becomes the next version in Bikeshed.",
      "- **Close** to keep the folder on `main` as it is. It becomes the document's next version in Bikeshed.",
      "",
      "To keep both, rename the folder on `main`, then close this.",
    ].join("\n");
  assert.equal(pulls(w)[0].body, folderBody());
  // What it deletes there is GitHub's file more, which merging takes out of the folder.
  assert.equal(filesOf(w, w.gh.state.branches[101]["bikeshed/guide"].sha)["docs/guide/more.png"], undefined);
  // A draft comes: the body is said again, still of the folder.
  const prefix = `docs/guide/drafts/${randomBytes(8).toString("hex")}`;
  w.bucket.objects.set(`${prefix}/index.md`, Buffer.from("# Guide, a draft\n"));
  w.bucket.objects.set(`${prefix}/index.html`, Buffer.from("<p>Guide, a draft</p>"));
  w.doc("guide").draft = { baseVersion: w.doc("guide").currentVersion, storagePrefix: prefix, entry: "index.html", sourceEntry: "index.md", bytes: 17, updatedByEmail: "ana@example.com" };
  w.clock += MIN;
  await w.kick();
  assert.equal(w.item("guide").pr.carried.draft, prefix);
  assert.ok(w.asked("PATCH", "/pulls/1").some((r) => r.json.body === folderBody()), "said again, of the folder");
});

test("a document never sent, its file name given before arrivals are planned, meets GitHub's page at its exact path: a pull request from the head, never a twin", async () => {
  const w = world();
  w.push({ "docs/plan.md": "# Plan, on GitHub\n" });
  const head = w.head().sha;
  // Plan has no file name yet: ingest names it before what comes in is planned (call 11).
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan, in Bikeshed\n") });
  assert.equal(w.doc("plan").fileName, undefined);
  await w.pass();
  assert.equal(w.doc("plan").fileName, "plan.md");
  const docs = [...w.store.keys()].filter((k) => /^docs\/[^/]+$/.test(k));
  assert.deepEqual(docs, ["docs/plan"], "GitHub's page came in as no document of its own");
  assert.equal((w.mapping("hb").attention ?? []).filter((a) => a.docId === undefined).length, 0, "and is no page entry");
  assert.equal(w.files()["docs/plan.md"], "# Plan, on GitHub\n");
  const [commit, ...more] = above(w, "bikeshed/plan", head);
  assert.equal(more.length, 0);
  assert.deepEqual(commit.parents, [head], "always from the head");
  assert.equal(filesOf(w, commit.sha)["docs/plan.md"], "# Plan, in Bikeshed\n");
  assert.equal(
    pulls(w)[0].body,
    [
      "`plan.md` is new in Bikeshed, and `main` has a file of the same name, so Bikeshed put its copy here instead of over it.",
      "",
      "- **Merge** to make Bikeshed's copy the file. What you merge becomes the next version in Bikeshed.",
      "- **Close** to keep the file on `main`. It becomes the document's next version in Bikeshed.",
      "",
      "To keep both, rename the file on `main`, then close this.",
    ].join("\n"),
  );
  // A record for the pull request alone, naming no file of the branch's.
  const rec = w.item("plan");
  assert.deepEqual([rec.root, rec.paths, rec.version, rec.pr.kind, rec.pr.base, rec.pr.number], ["hb", {}, null, "taken", head, 1]);
  assert.deepEqual(said(w, "plan"), { state: "conflict", reason: "taken-on-github", path: "docs/plan.md", detail: ["docs/plan.md"], pr: 1 });
  // And so it stays: the page never comes in, and nothing more opens.
  w.clock += MIN;
  await w.kick();
  assert.deepEqual([[...w.store.keys()].filter((k) => /^docs\/[^/]+$/.test(k)), pulls(w).length, ours(w)], [["docs/plan"], 1, ["bikeshed/plan"]]);
});

for (const [at, step] of [
  ["the ref", (req, path, res) => req.method === "POST" && path.endsWith("/git/refs") && res.status === 201],
  ["the commit", (req, path) => req.method === "POST" && path.endsWith("/git/commits")],
  ["the ref update", (req, path) => req.method === "PATCH" && path.includes("/git/refs/heads/bikeshed/")],
  ["the pull request", (req, path) => req.method === "POST" && path.endsWith("/pulls")],
]) {
  test(`a crash after ${at} resumes without a second branch, commit or pull request`, async () => {
    const w = world();
    const agreed = await bothSides(w);
    // GitHub's own branch at plan's name, so the pull request's branch is the next one.
    w.gh.state.branches[101]["bikeshed/deck"] = { sha: agreed, tree: w.gh.state.commits[`101:${agreed}`].tree };
    let died = false;
    w.tap({
      after: (req, path, res) => {
        if (!died && step(req, path, res)) {
          died = true;
          throw new Error("the pass died");
        }
      },
    });
    await assert.rejects(w.pass());
    assert.ok(died);
    // Written ahead of the request that made it: the next pass finds its own.
    assert.equal(w.item("deck").pr.branch, "bikeshed/deck-2");
    w.tap({});
    // Meanwhile GitHub moves on, elsewhere.
    w.push({ "LICENSE": "MIT\n" });
    w.clock += MIN;
    await w.pass();
    assert.deepEqual(ours(w), ["bikeshed/deck", "bikeshed/deck-2"], "no second branch of its own");
    assert.equal(above(w, "bikeshed/deck-2", agreed).length, 1, "one commit");
    assert.deepEqual(pulls(w).map((p) => [p.number, p.head, p.labels]), [[1, "bikeshed/deck-2", ["bikeshed"]]], "one pull request");
    assert.deepEqual([w.item("deck").pr.number, said(w, "deck").pr], [1, 1]);
    assert.equal(filesOf(w, w.gh.state.branches[101]["bikeshed/deck-2"].sha)["docs/deck/index.md"], "# Deck, second\n");
  });
}

test("a refused label or review request still records the pull request", async () => {
  const w = world();
  await bothSides(w);
  w.gh.state.fail["/repositories/101/issues/1/labels"] = 403;
  w.gh.state.collaborators[101] = ["someone-else"];
  await w.pass();
  assert.deepEqual(pulls(w).map((p) => [p.number, p.labels, p.reviewers]), [[1, [], []]]);
  assert.equal(w.item("deck").pr.number, 1);
  assert.deepEqual(said(w, "deck"), { state: "conflict", reason: "changed-on-github", path: "docs/deck", detail: ["docs/deck/index.md"], pr: 1 });
  assert.equal(w.conn().state, "active", "nothing pauses");
});

test("a refused pull request holds changed-on-github, its branch deleted, and isn't asked again within the hour", async () => {
  const w = world();
  await bothSides(w);
  w.gh.state.fail["/repositories/101/pulls"] = 403;
  await w.pass();
  assert.deepEqual(said(w, "deck"), { state: "held", reason: "changed-on-github", path: "docs/deck", detail: ["docs/deck/index.md"] });
  assert.deepEqual([pulls(w).length, ours(w), w.item("deck").pr], [0, [], undefined], "nothing of it is left");
  assert.equal(typeof w.conn().unreadable?.["pull:deck"], "number");
  assert.equal(w.conn().state, "active");
  delete w.gh.state.fail["/repositories/101/pulls"];
  w.gh.requests.length = 0;
  w.clock += 30 * MIN;
  await w.kick();
  assert.equal(w.asked("POST", "/git/refs").length, 0, "not within the hour");
  assert.deepEqual(said(w, "deck"), { state: "held", reason: "changed-on-github", path: "docs/deck", detail: ["docs/deck/index.md"] });
  w.clock += 31 * MIN;
  await w.kick();
  assert.equal(pulls(w).length, 1, "an hour on, asked again");
  assert.equal(said(w, "deck").state, "conflict");
});

test("GitHub refusing for good to read what a resumed pull request needs is that pull request refused, never the connection's pause", async () => {
  const w = world();
  const agreed = await bothSides(w);
  // The pass dies once the branch has moved to its commit, before the pull request is opened.
  let died = false;
  w.tap({
    after: (req, path) => {
      if (!died && req.method === "PATCH" && path.includes("/git/refs/heads/bikeshed/")) {
        died = true;
        throw new Error("the pass died");
      }
    },
  });
  await assert.rejects(w.pass());
  w.tap({});
  assert.equal(above(w, "bikeshed/deck", agreed).length, 1);
  // The next pass looks for the pull request it may have opened, and GitHub refuses the list for good.
  w.gh.state.fail["/repositories/101/pulls?"] = 403;
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(said(w, "deck"), { state: "held", reason: "changed-on-github", path: "docs/deck", detail: ["docs/deck/index.md"] });
  assert.deepEqual([w.conn().state, typeof w.conn().unreadable?.["pull:deck"], w.item("deck").pr, ours(w), pulls(w).length], ["active", "number", undefined, [], 0], "remembered, its record and its own branch let go");
});

test("a working copy no different from the branch's start opens nothing and waits editing", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  // A draft holding just what was agreed: Bikeshed's copy is what GitHub's branch started from.
  draft(w, "plan", "# Plan\n");
  w.clock += MIN;
  w.gh.requests.length = 0;
  await w.pass();
  assert.deepEqual([w.asked("POST", "/git/refs").length, w.asked("POST", "/pulls").length, ours(w)], [0, 0, []]);
  assert.deepEqual(said(w, "plan"), { state: "held", reason: "editing", path: "docs/plan.md", detail: ["docs/plan.md"] });
  assert.equal(w.item("plan").pr, undefined);
});

test("a conflict's pull request reads the repository live just before each tree it makes, as the send does", async () => {
  const w = world();
  await bothSides(w);
  w.gh.requests.length = 0;
  await w.pass();
  // Every write, and the reads of the repository itself; other reads (branches, trees, comparisons) come before them all.
  const seen = w.gh.requests.filter((r) => r.method !== "GET" || r.path === "/repositories/101");
  const trees = seen.flatMap((r, i) => (r.method === "POST" && r.path.endsWith("/git/trees") ? [i] : []));
  assert.equal(seen.filter((r) => r.method === "POST" && r.path.endsWith("/pulls")).length, 1, "a pull request was made");
  assert.ok(trees.length >= 1, "with its tree");
  for (const i of trees) assert.deepEqual([seen[i - 1]?.method, seen[i - 1]?.path], ["GET", "/repositories/101"], `the request before tree ${i}`);
});

test("a public repository: a document made private before the commit is never carried, read live as the send reads it", async () => {
  const w = world();
  const open = [{ folderId: "hb", visibility: "public", expiresAt: null }];
  Object.assign(w.gh.state.repos[7][0], { visibility: "public", private: false });
  Object.assign(w.store.get(CONN), { visibility: "public", private: false });
  Object.assign(w.store.get("folders/hb"), { visibility: "public", reach: open });
  const agreed = await bothSides(w);
  let moved = false;
  w.tap({
    before: (req, path) => {
      if (!moved && req.method === "POST" && path.endsWith("/git/trees")) {
        moved = true;
        // Into a private folder, after the loop listed it: no longer one a public repository may hold.
        w.doc("deck").folderId = "plain";
      }
    },
  });
  await w.pass();
  assert.ok(moved);
  assert.equal(w.asked("POST", "/pulls").length, 0);
  // Every commit GitHub holds, one no branch names included: GitHub serves any of them by its SHA, and none carries Bikeshed's copy.
  const commits = Object.entries(w.gh.state.commits).filter(([k]) => k.startsWith("101:"));
  assert.ok(commits.every(([, c]) => w.files(c.tree)["docs/deck/index.md"] !== "# Deck, second\n"), "the copy is never carried");
  // Out of the tree now, its files leave the branch, and what it had written ahead for a pull request is let go of: its branch,
  // still Bikeshed's own at its start, is deleted, and its record goes (call 7).
  assert.equal(w.files()["docs/deck/index.md"], undefined);
  assert.deepEqual([ours(w), w.asked("DELETE", "/git/refs/heads/bikeshed/deck").length, w.item("deck")], [[], 1, undefined]);
  assert.ok(agreed);
});

test("an AGENTS.md holding a credential is never carried: a draft that lands as agents.md is refused credential", async () => {
  const w = world();
  w.publish("agents", "hb", { title: "Agents", ...md("# Agents\n") });
  await w.pass();
  assert.equal(w.files()["docs/agents.md"], "# Agents\n");
  w.push({ "docs/agents.md": "# Agents, edited on GitHub\n" });
  // Shaped like a token, made here and now, so nothing token-shaped is ever committed.
  const token = ["gh", "p_", randomBytes(18).toString("hex")].join("");
  draft(w, "agents", `# Agents\n\nDeploy with ${token}\n`);
  w.clock += MIN;
  w.gh.requests.length = 0;
  await w.pass();
  assert.ok(!JSON.stringify(w.gh.requests.map((r) => r.body ?? "")).includes(token), "the credential never left");
  assert.deepEqual([w.asked("POST", "/git/refs").length, ours(w), pulls(w).length], [0, [], 0]);
  assert.deepEqual(said(w, "agents"), { state: "refused", reason: "credential", path: "docs/agents.md", detail: ["docs/agents.md"] });
});

test("ten pull requests a loop, the rest the next", async () => {
  const w = world();
  const ids = Array.from({ length: 12 }, (_, i) => `p${String(i).padStart(2, "0")}`);
  for (const id of ids) w.publish(id, "hb", { title: id, ...md(`# ${id}\n`) });
  await w.pass();
  w.push(Object.fromEntries(ids.map((id) => [`docs/${id}.md`, `# ${id}, edited on GitHub\n`])));
  for (const id of ids) w.publish(id, "hb", md(`# ${id}, second\n`));
  w.clock += MIN;
  // Each loop reads the branch first: the pull requests each loop opened, and what each document said when the next loop began.
  const loops = [];
  w.tap({
    before: (req, path) => {
      if (req.method === "GET" && path.endsWith("/branches/main")) loops.push({ pulls: 0, said: ids.map((id) => said(w, id).pr ?? null) });
      if (req.method === "POST" && path.endsWith("/pulls")) loops[loops.length - 1].pulls += 1;
    },
  });
  await w.pass();
  assert.deepEqual(loops.map((l) => l.pulls), [10, 2], "ten in the first loop, the rest in the next, which it asked for");
  assert.deepEqual(loops[1].said, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, null, null], "the first loop said each number it had");
  assert.equal(pulls(w).length, 12);
  assert.deepEqual(ids.map((id) => said(w, id).pr), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
});

// --- While a pull request is open (call 5) ---------------------------------------------------

const { Timestamp } = require("firebase-admin/firestore");
const { trashDocument, restoreDocument } = require("../lib/lib/trash.js");
const { isTrashed } = require("../lib/lib/acl.js");
const { manageMapping } = require("../lib/lib/github/mappings.js");

/** What a person's request carries, in Bikeshed's own browser. */
const ctxOf = (w, who = "ana") => ({ db: w.db, caller: { uid: `u-${who}`, emailLower: `${who}@example.com`, email: `${who}@example.com`, channel: "web" }, actor: { uid: `u-${who}`, email: `${who}@example.com`, channel: "web" } });
/** Deck's pull request opened from bothSides: the commit both sides agreed, and the first commit on its branch. */
async function opened(w) {
  const agreed = await bothSides(w);
  await w.pass();
  const [first] = above(w, "bikeshed/deck", agreed);
  assert.deepEqual([pulls(w).length, w.item("deck").pr.number, w.item("deck").pr.head], [1, 1, first.sha]);
  w.clock += MIN;
  return { agreed, first: first.sha };
}
/** Every move of a branch of Bikeshed's, as GitHub was asked for it. */
const moves = (w) => w.gh.requests.filter((r) => r.method === "PATCH" && r.path.includes("/git/refs/heads/bikeshed/")).map((r) => r.json);

test("a new version while it is open is one commit on the branch's head, never forced, and the record carries it", async () => {
  const w = world();
  const { agreed, first } = await opened(w);
  const githubHead = w.head().sha;
  w.publish("deck", "hb", deck("# Deck, third\n", { "b.txt": "B\n" }));
  await w.kick();
  const [second, ...rest] = above(w, "bikeshed/deck", agreed);
  assert.deepEqual([rest.map((c) => c.sha), second.parents], [[first], [first]], "one commit, on the branch's head");
  assert.equal(second.message, "Bikeshed's copy of deck.md");
  assert.deepEqual(filesOf(w, second.sha), { "README.md": README, "docs/deck/index.md": "# Deck, third\n", "docs/deck/b.txt": "B\n" });
  assert.ok(moves(w).every((m) => m.force === false), "never forced");
  assert.equal(w.head().sha, githubHead, "nothing on the connected branch");
  assert.equal(pulls(w).length, 1, "the same pull request");
  const pr = w.item("deck").pr;
  assert.deepEqual([pr.number, pr.head, pr.carried, pr.paths, pr.owed], [1, second.sha, { version: "v3" }, { "docs/deck/b.txt": gitSha("B\n"), "docs/deck/index.md": gitSha("# Deck, third\n") }, undefined]);
  assert.deepEqual(said(w, "deck"), { state: "conflict", reason: "changed-on-github", path: "docs/deck", detail: ["docs/deck/index.md"], pr: 1 });
  // Carried, the next pass writes nothing more.
  w.gh.requests.length = 0;
  w.clock += MIN;
  await w.kick();
  assert.deepEqual([above(w, "bikeshed/deck", agreed).length, w.gh.requests.filter((r) => CONTENT.test(`${r.method} `) && !r.path.includes("/statuses/") && !r.path.includes("/access_tokens")).length], [2, 0]);
});

test("a person's commit on the branch is kept: Bikeshed's next commit builds on it", async () => {
  const w = world();
  const { agreed, first } = await opened(w);
  // Someone resolves the page on the branch, and adds a note beside it.
  w.push({ "docs/deck/index.md": "# Deck, resolved\n", "docs/deck/notes.txt": "N\n" }, { branch: "bikeshed/deck" });
  const theirs = w.gh.state.branches[101]["bikeshed/deck"].sha;
  // Bikeshed's next version changes only b.txt.
  w.publish("deck", "hb", deck("# Deck, second\n", { "b.txt": "B, third\n" }));
  await w.kick();
  const [mine, person, ...rest] = above(w, "bikeshed/deck", agreed);
  assert.deepEqual([person.sha, rest.map((c) => c.sha), mine.parents], [theirs, [first], [theirs]], "on top of the person's commit");
  assert.deepEqual(filesOf(w, mine.sha), { "README.md": README, "docs/deck/index.md": "# Deck, resolved\n", "docs/deck/notes.txt": "N\n", "docs/deck/b.txt": "B, third\n" }, "their page and note kept, Bikeshed's change on top");
  assert.ok(moves(w).every((m) => m.force === false));
  assert.equal(w.item("deck").pr.head, mine.sha);
  assert.deepEqual(w.item("deck").pr.carried, { version: "v3" });
});

test("a draft saved while it is open is carried when the next pass runs, and the body then says closing drops it", async () => {
  const w = world();
  const { agreed, first } = await opened(w);
  assert.doesNotMatch(pulls(w)[0].body, /dropped/);
  // Saving a draft starts no pass: the next one that runs, for any reason, carries it.
  const prefix = draft(w, "deck", "# Deck, a draft\n");
  await w.kick("open", "deck", "open");
  const [second] = above(w, "bikeshed/deck", agreed);
  assert.deepEqual(second.parents, [first]);
  assert.equal(filesOf(w, second.sha)["docs/deck/index.md"], "# Deck, a draft\n");
  assert.deepEqual(w.item("deck").pr.carried, { version: "v2", draft: prefix });
  assert.match(pulls(w)[0].body, /It becomes the next version in Bikeshed, and the edits it carries that weren't yet published in Bikeshed are dropped\./);
  assert.equal(w.item("deck").pr.owed, undefined, "the body said, nothing owed");
  // The draft discarded: the version is carried again, and the body no longer says it drops anything.
  delete w.doc("deck").draft;
  w.clock += MIN;
  await w.kick();
  const [third] = above(w, "bikeshed/deck", agreed);
  assert.deepEqual([third.parents, filesOf(w, third.sha)["docs/deck/index.md"], w.item("deck").pr.carried], [[second.sha], "# Deck, second\n", { version: "v2" }]);
  assert.doesNotMatch(pulls(w)[0].body, /dropped/);
});

test("GitHub's edit to the connected branch while it is open is not taken, and the document stays conflict", async () => {
  const w = world();
  const { agreed } = await opened(w);
  w.push({ "docs/deck/index.md": "# Deck, edited again on GitHub\n" });
  await w.kick();
  assert.equal(w.doc("deck").currentVersion, "v2", "no version from GitHub");
  assert.equal(above(w, "bikeshed/deck", agreed).length, 1, "nothing more on the branch");
  assert.deepEqual(said(w, "deck"), { state: "conflict", reason: "changed-on-github", path: "docs/deck", detail: ["docs/deck/index.md"], pr: 1 });

  // A draft carried, then discarded: Bikeshed holds just what was agreed, and GitHub's next edit is still left to the pull request.
  const v = world();
  v.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await v.pass();
  v.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  draft(v, "plan", "# Plan, a draft\n");
  v.clock += MIN;
  await v.pass();
  assert.equal(v.item("plan").pr.number, 1);
  delete v.doc("plan").draft;
  v.push({ "docs/plan.md": "# Plan, edited again on GitHub\n" });
  v.clock += MIN;
  await v.kick();
  assert.equal(v.doc("plan").currentVersion, "v1", "GitHub's edit is not taken");
  assert.equal(v.store.get("docs/plan/versions/v2"), undefined);
  assert.deepEqual(said(v, "plan"), { state: "conflict", reason: "changed-on-github", path: "docs/plan.md", detail: ["docs/plan.md"], pr: 1 });
  assert.equal(v.files()["docs/plan.md"], "# Plan, edited again on GitHub\n");
});

test("a crash between an open pull request's commit and its branch's move resumes without a second commit", async () => {
  const w = world();
  const { agreed, first } = await opened(w);
  w.publish("deck", "hb", deck("# Deck, third\n", { "b.txt": "B\n" }));
  let died = false;
  w.tap({
    before: (req, path) => {
      if (!died && req.method === "PATCH" && path.includes("/git/refs/heads/bikeshed/")) {
        died = true;
        throw new Error("the pass died");
      }
    },
  });
  await assert.rejects(w.kick());
  w.tap({});
  const ahead = w.item("deck").pr;
  assert.equal(w.gh.state.branches[101]["bikeshed/deck"].sha, first, "the branch didn't move");
  assert.deepEqual([ahead.head, typeof ahead.next], [first, "string"], "its commit written ahead as next, head still the branch's");
  assert.deepEqual(ahead.carried, { version: "v2" }, "and what it carries only once the branch has moved");
  w.clock += MIN;
  w.gh.requests.length = 0;
  await w.kick();
  const [second, ...rest] = above(w, "bikeshed/deck", agreed);
  assert.deepEqual([second.sha, rest.map((c) => c.sha), w.asked("POST", "/git/commits").length], [ahead.next, [first], 0], "moved to the commit made, no second one");
  assert.deepEqual([w.item("deck").pr.head, w.item("deck").pr.next, w.item("deck").pr.carried], [ahead.next, undefined, { version: "v3" }]);
});

// --- Closing the ones Bikeshed no longer needs (call 7) ----------------------------------------

/** The requests a close made, in order. */
const closing = (w) => w.gh.requests.filter((r) => /\/issues\/\d+\/comments$|\/pulls\/\d+$|\/git\/refs\/heads\/bikeshed\//.test(r.path) && r.method !== "GET").map((r) => `${r.method} ${r.path.replace("/repositories/101", "")}`);

test("the document goes to the Trash: Bikeshed comments, closes it, deletes its branch, drops pr, and the document holds as 4a holds a trashed one", async () => {
  const w = world();
  await opened(w);
  const githubHead = w.head().sha;
  await w.run(() => trashDocument(ctxOf(w), "deck"));
  w.gh.requests.length = 0;
  await w.kick();
  const [pr] = pulls(w);
  assert.deepEqual([pr.state, pr.merged, pr.comments], ["closed", false, ["Bikeshed closed this: `deck.md` is in the Trash in Bikeshed."]]);
  assert.deepEqual(closing(w), ["POST /issues/1/comments", "PATCH /pulls/1", "DELETE /git/refs/heads/bikeshed/deck"], "a comment first, then the close, then the branch");
  assert.deepEqual(ours(w), []);
  // As 4a holds one in the Trash that GitHub changed: its record as agreed, GitHub's copy as it is, until Restore settles it.
  const rec = w.item("deck");
  assert.deepEqual([rec.pr, rec.version, Object.keys(rec.paths).sort()], [undefined, "v1", ["docs/deck/a.txt", "docs/deck/index.md"]]);
  assert.equal(w.head().sha, githubHead, "nothing on the connected branch");
  assert.deepEqual(said(w, "deck"), { state: "held", reason: "changed-on-github", path: "docs/deck", detail: ["docs/deck/index.md"] });
  // Closed once.
  w.clock += MIN;
  await w.kick();
  assert.deepEqual([pulls(w).length, pulls(w)[0].comments.length], [1, 1]);
});

for (const [why, stop] of [
  ["refused, its version holding a credential in AGENTS.md", (w) => w.publish("deck", "hb", deck("# Deck, second\n", { "b.txt": "B\n", "AGENTS.md": `Deploy with ${["gh", "p_", randomBytes(18).toString("hex")].join("")}\n` }))],
  ["left alone by .bikeshedignore", (w) => w.push({ ".bikeshedignore": "deck/\n" })],
  ["moved out of the tree", (w) => void (w.doc("deck").folderId = "plain")],
]) {
  test(`the document stops syncing, ${why}: the same close, with the stopped comment`, async () => {
    const w = world();
    await opened(w);
    stop(w);
    w.gh.requests.length = 0;
    await w.kick();
    const [pr] = pulls(w);
    assert.deepEqual([pr.state, pr.merged, pr.comments], ["closed", false, ["Bikeshed closed this: `deck.md` no longer syncs with `main`."]]);
    assert.deepEqual(closing(w), ["POST /issues/1/comments", "PATCH /pulls/1", "DELETE /git/refs/heads/bikeshed/deck"]);
    assert.deepEqual([ours(w), w.item("deck")?.pr, said(w, "deck").pr], [[], undefined, undefined]);
    assert.notEqual(said(w, "deck").state, "conflict");
  });
}

for (const [why, stop] of [
  ["left alone by .bikeshedignore", (w) => w.push({ ".bikeshedignore": "deck/\n" })],
  ["moved out of the tree", (w) => void (w.doc("deck").folderId = "plain")],
]) {
  test(`one a person closed before its document stopped syncing, ${why}, is let go of: its branch deleted, nothing of Bikeshed's dropped`, async () => {
    // Nothing will settle it while the document doesn't sync: it would keep its record's pull request, and Bikeshed's branch, for good.
    const w = world();
    await opened(w);
    w.closePull(1);
    stop(w);
    for (let i = 0; i < 3; i++) {
      w.clock += 3 * MIN;
      await w.kick();
    }
    assert.deepEqual([ours(w), w.item("deck")?.pr, said(w, "deck").pr], [[], undefined, undefined]);
    assert.deepEqual([pulls(w)[0].state, pulls(w)[0].comments], ["closed", []], "theirs, closed as they left it");
    assert.equal(w.doc("deck").currentVersion, "v2", "Bikeshed's copy kept");
  });
}

// --- Withheld from a public repository: a filed document made private (P6, ruling 5a-R45) ------------------------------------

/**
 * A public repository, Ana's Handbook public and Guides within it reaching as far, and Ben's Travel filed into Guides by Dana, public
 * and synced there, the only page of docs/Guides; then GitHub edits it and Ben publishes v2, a draft of v2 saved as well with `drafted`:
 * pull request #1 carries Bikeshed's copy. Travel's draft prefix, when it has one.
 */
async function filedPublic(w, { drafted } = {}) {
  const { folder } = require("./github-world.js");
  const { persistDocMembership } = require("../lib/lib/folders.js");
  const { fileDocument } = require("../lib/lib/placements.js");
  Object.assign(w.gh.state.repos[7][0], { visibility: "public", private: false });
  Object.assign(w.store.get(CONN), { visibility: "public", private: false });
  const reach = [{ folderId: "hb", visibility: "public", expiresAt: null }];
  Object.assign(w.store.get("folders/hb"), { visibility: "public", reach });
  Object.assign(w.store.get("folders/guides"), { reach });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.store.set("folders/bens", folder("bens", "Ben's", null, [], "ben"));
  w.store.set("profiles/u-dana", { name: "Dana R", chosen: true });
  w.store.set("users/u-dana", { uid: "u-dana", email: "dana@example.com" });
  const guides = w.store.get("folders/guides");
  for (const key of ["members", "suggesterMembers", "editorMembers"]) guides[key] = [...guides[key], "dana@example.com"].sort();
  guides.editors = ["dana@example.com"];
  w.publish("travel", "bens", { title: "Travel", by: "ben", ...md("# Travel\n") });
  Object.assign(w.doc("travel"), { editors: ["dana@example.com"] });
  await w.run(() => persistDocMembership(w.db, w.db.collection("docs").doc("travel")));
  await w.run(() => fileDocument(ctxOf(w, "dana"), { id: "travel", ref: w.db.collection("docs").doc("travel"), data: w.doc("travel") }, { folder: "guides", role: "editor" }));
  w.doc("travel").visibility = "public";
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], "# Travel\n");
  w.push({ "docs/Guides/travel.md": "# Travel, on GitHub\n" });
  w.publish("travel", "bens", { title: "Travel", by: "ben", ...md("# Travel, in Bikeshed\n") });
  const prefix = drafted ? draft(w, "travel", drafted) : undefined;
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([pulls(w).map((p) => [p.number, p.state]), said(w, "travel").state, w.item("travel").pr.carried], [[[1, "open"]], "conflict", { version: "v2", ...(prefix ? { draft: prefix } : {}) }]);
  return prefix;
}
/** Whether any commit of the repository's, on any branch, holds `text` anywhere. */
const inAnyCommit = (w, text) => Object.entries(w.gh.state.commits).some(([k, c]) => k.startsWith("101:") && Object.values(w.files(c.tree)).includes(text));
/** Travel's listings, by folder. */
const listedIn = (w) => (w.doc("travel").placements ?? []).map((x) => x.folderId).sort();

test("a filed document made private while its pull request is open in a public repository: closed with the stopped comment, its branch deleted, the private version in no commit, its pr let go (P6)", async () => {
  const w = world();
  await filedPublic(w);
  w.doc("travel").visibility = "private";
  w.publish("travel", "bens", { title: "Travel", by: "ben", ...md("# Travel, private now\n") });
  w.clock += MIN;
  await w.kick();
  const [pr] = pulls(w);
  assert.deepEqual([pr.state, pr.merged, pr.comments], ["closed", false, ["Bikeshed closed this: `travel.md` no longer syncs with `main`."]]);
  assert.deepEqual(ours(w), [], "its branch deleted");
  assert.equal(inAnyCommit(w, "# Travel, private now\n"), false, "the private version is in no commit, on any branch");
  assert.equal(w.files()["docs/Guides/travel.md"], undefined, "and what it had on the branch goes, as a withheld document's does");
  assert.deepEqual([w.item("travel")?.pr, said(w, "travel").state, said(w, "travel").reason, said(w, "travel").pr], [undefined, "held", "public-repo", undefined]);
  assert.deepEqual([listedIn(w), w.store.get("folders/guides").trashed], [["guides"], undefined], "still filed where Dana filed it");
  w.clock += MIN;
  await w.kick();
  assert.equal(pulls(w).length, 1, "no pull request opens for it");
});

for (const end of ["closed", "merged"]) {
  test(`one a person ${end} before its filed document was made private in a public repository is let go of, never settled: its draft kept, no version from GitHub, its listing and folder where they were (P6, ruling 5a-R45)`, async () => {
    const w = world();
    const prefix = await filedPublic(w, { drafted: "# Travel, a draft\n" });
    if (end === "merged") w.mergePull(1, { files: { "docs/Guides/travel.md": "# Travel, merged\n" } });
    else w.closePull(1);
    // Before any pass reads the answer, Ben makes it private: it no longer syncs, so nothing of GitHub's becomes it.
    w.doc("travel").visibility = "private";
    for (let i = 0; i < 3; i++) {
      w.clock += 3 * MIN;
      await w.kick();
    }
    const vs = [...w.store.keys()].filter((k) => k.startsWith("docs/travel/versions/") && k.split("/").length === 4).map((k) => k.split("/")[3]).sort();
    assert.deepEqual([vs, w.doc("travel").currentVersion], [["v1", "v2"], "v2"], "no version from GitHub");
    assert.deepEqual([w.doc("travel").draft?.storagePrefix, [...w.bucket.objects.keys()].some((k) => k.startsWith(`${prefix}/`))], [prefix, true], "the draft kept, its bytes too");
    assert.deepEqual([pulls(w).map((p) => [p.number, p.state, p.merged, p.comments.length]), ours(w), w.item("travel")?.pr], [[[1, "closed", end === "merged", 0]], [], undefined], "theirs, as they left it; Bikeshed's branch deleted; its pr let go");
    assert.deepEqual([listedIn(w), w.store.get("folders/guides").trashed], [["guides"], undefined], "still filed where Dana filed it, and Guides not in the Trash");
    assert.deepEqual([said(w, "travel").state, said(w, "travel").reason], ["held", "public-repo"]);
    assert.equal(w.files()["docs/Guides/travel.md"], undefined, "what was on the branch goes, as a withheld document's does");
  });
}

test("a branch a person pushed to is not deleted", async () => {
  const w = world();
  await opened(w);
  w.push({ "docs/deck/notes.txt": "N\n" }, { branch: "bikeshed/deck" });
  const theirs = w.gh.state.branches[101]["bikeshed/deck"].sha;
  await w.run(() => trashDocument(ctxOf(w), "deck"));
  w.gh.requests.length = 0;
  await w.kick();
  assert.deepEqual([pulls(w)[0].state, pulls(w)[0].comments.length], ["closed", 1]);
  assert.deepEqual(closing(w), ["POST /issues/1/comments", "PATCH /pulls/1"], "no deletion");
  assert.equal(w.gh.state.branches[101]["bikeshed/deck"].sha, theirs, "their branch stays");
  assert.equal(w.item("deck").pr, undefined);
});

for (const [how, remove] of [
  ["removing the mapping", (w) => w.run(() => manageMapping(ctxOf(w), "remove", "hb"))],
  ["disconnecting", async (w) => assert.equal((await w.op({ op: "disconnect", folderId: "hb" })).status, 200)],
]) {
  test(`${how} closes its pull requests and deletes nothing in Bikeshed`, async () => {
    const w = world();
    await opened(w);
    const prefix = draft(w, "deck", "# Deck, a draft\n");
    const before = [...w.store.keys()].filter((k) => k.startsWith("docs/deck")).sort();
    await remove(w);
    for (let i = 0; i < 3 && w.mapping("hb"); i++) {
      w.clock += MIN;
      await w.kick("op", "101", "remove");
    }
    assert.equal(w.mapping("hb"), undefined, "removed");
    const [pr] = pulls(w);
    assert.deepEqual([pr.state, pr.merged, pr.comments], ["closed", false, ["Bikeshed closed this: `deck.md` no longer syncs with `main`."]]);
    assert.deepEqual(ours(w), []);
    // Nothing in Bikeshed: every version, the draft and its bytes stay, and nothing is in the Trash.
    assert.deepEqual([...w.store.keys()].filter((k) => k.startsWith("docs/deck")).sort(), before);
    assert.deepEqual([w.doc("deck").currentVersion, w.doc("deck").draft?.storagePrefix, w.doc("deck").trashed], ["v2", prefix, undefined]);
    assert.ok(w.bucket.objects.has(`${prefix}/index.md`));
  });
}

test("a paused mapping's pull requests are left alone", async () => {
  // Another mapping still sends, so each pass runs the pulls step.
  const w = world({ maps: ["hb", "ben"] });
  w.publish("ideas", "ben-notes", { title: "Ideas", by: "ben", ...md("# Ideas\n") });
  const { agreed, first } = await opened(w);
  assert.equal(w.files()["ben/ideas.md"], "# Ideas\n");
  await w.run(() => manageMapping(ctxOf(w), "pause", "hb"));
  w.publish("deck", "hb", deck("# Deck, third\n", { "b.txt": "B\n" }));
  w.gh.requests.length = 0;
  await w.kick();
  await w.run(() => trashDocument(ctxOf(w), "deck"));
  w.publish("ideas", "ben-notes", { by: "ben", ...md("# Ideas, second\n") });
  w.clock += MIN;
  await w.kick();
  assert.equal(w.files()["ben/ideas.md"], "# Ideas, second\n", "the other mapping sent");
  assert.deepEqual(w.gh.requests.filter((r) => /\/pulls|\/issues\/|\/git\/refs\/heads\/bikeshed/.test(r.path) && r.method !== "GET").map((r) => r.path), [], "nothing asked of its pull request");
  assert.deepEqual([pulls(w)[0].state, pulls(w)[0].comments, above(w, "bikeshed/deck", agreed).map((c) => c.sha)], ["open", [], [first]]);
  assert.equal(w.item("deck").pr.number, 1);

  // Moved into another synced folder while the one its record is in is paused: it waits for that folder, its pull request with it.
  const v = world({ maps: ["hb", "ben"] });
  await opened(v);
  await v.run(() => manageMapping(ctxOf(v), "pause", "hb"));
  v.doc("deck").folderId = "ben-notes";
  v.gh.requests.length = 0;
  await v.kick();
  assert.deepEqual(said(v, "deck").reason, "folder-paused");
  assert.deepEqual(v.gh.requests.filter((r) => /\/pulls|\/issues\/|\/git\//.test(r.path) && r.method !== "GET").map((r) => r.path), []);
  assert.deepEqual([pulls(v)[0].state, ours(v), v.item("deck").pr.number], ["open", ["bikeshed/deck"], 1]);
});

// --- What a pull request needs, refused or failing ------------------------------------------------

test("GitHub refusing for good to read the tree a pull request starts from is that document's refusal, never the connection's pause", async () => {
  const w = world();
  const agreed = await bothSides(w);
  const start = w.gh.state.commits[`101:${agreed}`].tree;
  w.gh.state.fail[`/repositories/101/git/trees/${start}`] = 403;
  await w.pass();
  assert.deepEqual([w.conn().state, typeof w.conn().unreadable?.["pull:deck"], w.item("deck").pr, ours(w), pulls(w).length], ["active", "number", undefined, [], 0]);
  assert.deepEqual(said(w, "deck"), { state: "held", reason: "changed-on-github", path: "docs/deck", detail: ["docs/deck/index.md"] });
});

test("GitHub refusing for good to show a resumed pull request's branch is that document's refusal, never the connection's pause", async () => {
  const w = world();
  await bothSides(w);
  let died = false;
  w.tap({
    after: (req, path) => {
      if (!died && req.method === "PATCH" && path.includes("/git/refs/heads/bikeshed/")) {
        died = true;
        throw new Error("the pass died");
      }
    },
  });
  await assert.rejects(w.pass());
  w.tap({});
  w.gh.state.fail["/repositories/101/branches/bikeshed/"] = 403;
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.conn().state, typeof w.conn().unreadable?.["pull:deck"], w.item("deck").pr, pulls(w).length], ["active", "number", undefined, 0]);
  assert.deepEqual(said(w, "deck").state, "held");
});

test("a credential found on a resume lets go of the branch it made, still at its start", async () => {
  const w = world();
  w.publish("agents", "hb", { title: "Agents", ...md("# Agents\n") });
  await w.pass();
  w.push({ "docs/agents.md": "# Agents, edited on GitHub\n" });
  w.publish("agents", "hb", md("# Agents, second\n"));
  w.clock += MIN;
  let died = false;
  w.tap({
    after: (req, path, res) => {
      if (!died && req.method === "POST" && path.endsWith("/git/refs") && res.status === 201) {
        died = true;
        throw new Error("the pass died");
      }
    },
  });
  await assert.rejects(w.pass());
  w.tap({});
  assert.deepEqual(ours(w), ["bikeshed/agents"]);
  const token = ["gh", "p_", randomBytes(18).toString("hex")].join("");
  draft(w, "agents", `# Agents\n\nDeploy with ${token}\n`);
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(said(w, "agents"), { state: "refused", reason: "credential", path: "docs/agents.md", detail: ["docs/agents.md"] });
  assert.deepEqual([ours(w), w.item("agents").pr], [[], undefined], "its own branch deleted, its pr let go of");
});

test("a draft whose page Storage doesn't have is carried by nothing: the record and the body say no draft", async () => {
  const w = world();
  await bothSides(w);
  const prefix = draft(w, "deck", "# Deck, a draft\n");
  w.bucket.objects.delete(`${prefix}/index.md`);
  await w.pass();
  assert.equal(pulls(w).length, 1);
  assert.deepEqual(w.item("deck").pr.carried, { version: "v2" });
  assert.doesNotMatch(pulls(w)[0].body, /dropped/);
  assert.equal(filesOf(w, w.item("deck").pr.head)["docs/deck/index.md"], "# Deck, second\n");
});

test("a label or review request GitHub fails for now leaves the settle whole, and is asked again on a later pass while it is open", async () => {
  const w = world();
  await bothSides(w);
  w.gh.state.fail["/repositories/101/issues/1/labels"] = 502;
  w.gh.state.fail["/repositories/101/pulls/1/requested_reviewers"] = 502;
  const githubHead = w.head().sha;
  await w.pass();
  assert.deepEqual(pulls(w).map((p) => [p.number, p.labels, p.reviewers]), [[1, [], []]]);
  assert.deepEqual(w.item("deck").pr.owed, ["label", "review"]);
  // The statuses, the attention list and the commit status were all written.
  assert.deepEqual(said(w, "deck"), { state: "conflict", reason: "changed-on-github", path: "docs/deck", detail: ["docs/deck/index.md"], pr: 1 });
  assert.deepEqual(w.mapping("hb").attention.map((a) => [a.docId, a.pr]), [["deck", 1]]);
  assert.deepEqual(w.gh.state.statuses[101][githubHead].map((x) => x.description), ["Bikeshed: 1 in pull requests"]);
  delete w.gh.state.fail["/repositories/101/issues/1/labels"];
  delete w.gh.state.fail["/repositories/101/pulls/1/requested_reviewers"];
  w.clock += MIN;
  await w.kick();
  assert.deepEqual(pulls(w).map((p) => [p.labels, p.reviewers]), [[["bikeshed"], ["ana-gh"]]]);
  assert.equal(w.item("deck").pr.owed, undefined);
  w.gh.requests.length = 0;
  w.clock += MIN;
  await w.kick();
  assert.deepEqual([w.asked("POST", "/labels").length, w.asked("POST", "/requested_reviewers").length], [0, 0], "not asked again once done");
});

test("a public repository: a document made private after its commit is never moved onto its branch, read live again before the move", async () => {
  const w = world();
  const open = [{ folderId: "hb", visibility: "public", expiresAt: null }];
  Object.assign(w.gh.state.repos[7][0], { visibility: "public", private: false });
  Object.assign(w.store.get(CONN), { visibility: "public", private: false });
  Object.assign(w.store.get("folders/hb"), { visibility: "public", reach: open });
  await bothSides(w);
  let moved = false;
  w.tap({
    after: (req, path) => {
      if (!moved && req.method === "POST" && path.endsWith("/git/commits")) {
        moved = true;
        // Into a private folder once the commit is made, before the branch moves to it.
        w.doc("deck").folderId = "plain";
      }
    },
  });
  await w.pass();
  assert.ok(moved);
  assert.deepEqual([moves(w), w.asked("POST", "/pulls").length], [[], 0], "the branch never moved to it");
});

test("a lease lost mid-way stops the next write: no pull request is opened", async () => {
  const w = world();
  await bothSides(w);
  w.tap({
    after: (req, path) => {
      if (req.method === "PATCH" && path.includes("/git/refs/heads/bikeshed/")) w.conn().lease = { holder: "elsewhere", run: "elsewhere", until: Timestamp.fromMillis(w.clock + 10 * MIN) };
    },
  });
  const ran = await w.pass();
  assert.equal(ran.outcome, "lost");
  assert.equal(w.asked("POST", "/pulls").length, 0);
});

test("a write-ahead the pass left keeps a pull request: settled, the record still names it, and so it is closed", async () => {
  const w = world();
  await opened(w);
  // Moved out of the tree: the send removes its files, and the pass dies once the connected branch has moved.
  w.doc("deck").folderId = "plain";
  let died = false;
  w.tap({
    after: (req, path) => {
      if (!died && req.method === "PATCH" && path.endsWith("/git/refs/heads/main")) {
        died = true;
        throw new Error("the pass died");
      }
    },
  });
  await assert.rejects(w.kick());
  w.tap({});
  assert.ok(w.conn().pending, "a write-ahead record left");
  w.clock += MIN;
  await w.kick();
  assert.equal(w.conn().pending, undefined);
  assert.deepEqual([pulls(w)[0].state, pulls(w)[0].comments], ["closed", ["Bikeshed closed this: `deck.md` no longer syncs with `main`."]]);
  assert.equal(w.item("deck"), undefined);
});

test("ingest's agreement keeps a record's pull request: one settled stays for the pulls step to let go of", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  const agreed = w.item("plan").commit;
  const pr = { branch: "bikeshed/plan", base: agreed, kind: "changed", number: 7, head: agreed, closed: { merged: false, at: 1, bot: false }, closing: true, at: Timestamp.fromMillis(1) };
  w.item("plan").pr = pr;
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  w.clock += MIN;
  // GitHub asks for a wait as the pulls step reads the branch: the record is as ingest's agreement left it.
  const wait = { status: 429, headers: { "content-type": "application/json", "retry-after": "60" }, body: JSON.stringify({ message: "slow down" }) };
  w.tap({ before: (req, path) => (req.method === "GET" && path.endsWith("/branches/bikeshed/plan") ? wait : undefined) });
  await assert.rejects(w.pass(), (e) => e?.status === 429);
  assert.equal(w.doc("plan").currentVersion, "v2", "GitHub's edit came in");
  assert.deepEqual(w.item("plan").pr, pr);
});

test("GitHub refusing for good to carry an open pull request further leaves it open as it is, carried no further within the hour", async () => {
  const w = world();
  const { agreed, first } = await opened(w);
  w.publish("deck", "hb", deck("# Deck, third\n", { "b.txt": "B\n" }));
  let refusing = true;
  w.tap({ before: (req, path) => (refusing && req.method === "POST" && path.endsWith("/git/trees") ? { status: 422, headers: { "content-type": "application/json" }, body: JSON.stringify({ message: "refused" }) } : undefined) });
  await w.kick();
  assert.deepEqual([pulls(w)[0].state, above(w, "bikeshed/deck", agreed).map((c) => c.sha), w.item("deck").pr.head, w.item("deck").pr.carried], ["open", [first], first, { version: "v2" }]);
  assert.deepEqual([w.conn().state, typeof w.conn().unreadable?.["pull:deck"]], ["active", "number"]);
  assert.deepEqual(said(w, "deck"), { state: "conflict", reason: "changed-on-github", path: "docs/deck", detail: ["docs/deck/index.md"], pr: 1 });
  refusing = false;
  w.gh.requests.length = 0;
  w.clock += 30 * MIN;
  await w.kick();
  assert.equal(w.asked("POST", "/git/trees").length, 0, "not within the hour");
  w.clock += 31 * MIN;
  await w.kick();
  assert.deepEqual([above(w, "bikeshed/deck", agreed).length, w.item("deck").pr.carried], [2, { version: "v3" }], "an hour on, carried");
});

test("a new version past one commit's budgets leaves the open pull request as it is, the document still in it with its number", async () => {
  const w = world();
  const { agreed, first } = await opened(w);
  const many = Object.fromEntries(Array.from({ length: 301 }, (_, i) => [`p${String(i).padStart(3, "0")}.txt`, `${i}\n`]));
  w.publish("deck", "hb", deck("# Deck, third\n", many));
  await w.kick();
  assert.deepEqual([pulls(w)[0].state, above(w, "bikeshed/deck", agreed).map((c) => c.sha), w.item("deck").pr.number, w.item("deck").pr.carried], ["open", [first], 1, { version: "v2" }]);
  assert.deepEqual(said(w, "deck"), { state: "conflict", reason: "changed-on-github", path: "docs/deck", detail: ["docs/deck/index.md"], pr: 1 });
});

/** Every warning a pass logs while `run` runs. */
async function warned(run) {
  const said = [];
  const was = console.warn;
  console.warn = (...args) => void said.push(args.join(" "));
  try {
    await run();
  } finally {
    console.warn = was;
  }
  return said;
}

test("a removal waits out GitHub's wait, and a close GitHub fails for now, and closes its pull requests before it goes (ruling 5a-R23)", async () => {
  const w = world();
  await opened(w);
  w.conn().retryAt = Timestamp.fromMillis(w.clock + 30 * MIN);
  await w.run(() => manageMapping(ctxOf(w), "remove", "hb"));
  w.gh.requests.length = 0;
  await assert.rejects(w.kick("op", "101", "remove"), /wait/);
  assert.deepEqual([w.mapping("hb")?.state, w.item("deck")?.pr?.number, pulls(w)[0].state], ["removing", 1, "open"], "it waits, its record and pull request kept");
  assert.deepEqual(w.gh.requests.filter((r) => r.method !== "GET" && !r.path.includes("/access_tokens")).length, 0, "nothing asked of GitHub meanwhile");
  w.clock += 31 * MIN;
  await w.kick("op", "101", "remove");
  assert.deepEqual([w.mapping("hb"), pulls(w)[0].state, pulls(w)[0].comments], [undefined, "closed", ["Bikeshed closed this: `deck.md` no longer syncs with `main`."]]);

  // GitHub failing the comment for now: the removal is tried again, and goes once its pull request is closed.
  const v = world();
  await opened(v);
  v.gh.state.fail["/repositories/101/issues/1/comments"] = 502;
  await v.run(() => manageMapping(ctxOf(v), "remove", "hb"));
  await assert.rejects(v.kick("op", "101", "remove"));
  assert.deepEqual([v.mapping("hb")?.state, v.item("deck")?.pr?.number, pulls(v)[0].state], ["removing", 1, "open"]);
  delete v.gh.state.fail["/repositories/101/issues/1/comments"];
  v.clock += MIN;
  await v.kick("op", "101", "remove");
  assert.deepEqual([v.mapping("hb"), pulls(v)[0].state, pulls(v)[0].comments.length, ours(v)], [undefined, "closed", 1, []]);
});

test("a removal goes ahead without closing only when GitHub can never be asked, and logs the pull requests it leaves open (ruling 5a-R23)", async () => {
  const w = world();
  await opened(w);
  await w.run(() => manageMapping(ctxOf(w), "remove", "hb"));
  // The App uninstalled: GitHub can never be asked about this repository again.
  w.gh.state.installations = [];
  const said = await warned(() => w.kick("op", "101", "remove"));
  assert.deepEqual([w.mapping("hb"), w.conn(), pulls(w)[0].state, pulls(w)[0].comments], [undefined, undefined, "open", []]);
  assert.ok(said.some((l) => /left 1 pull request open/.test(l) && l.includes("#1")), `it says which: ${JSON.stringify(said)}`);
});

test("a removal that leaves open a pull request not yet numbered logs it with no number, never by its branch, which holds the document's file name", async () => {
  const w = world();
  await bothSides(w);
  // A pass that dies just before opening the pull request: its record's pr is written ahead, with its branch and no number.
  let died = false;
  w.tap({
    before: (req, path) => {
      if (!died && req.method === "POST" && path.endsWith("/pulls")) {
        died = true;
        throw new Error("the pass died");
      }
    },
  });
  await assert.rejects(w.pass());
  w.tap({});
  assert.deepEqual([w.item("deck").pr.branch, w.item("deck").pr.number], ["bikeshed/deck", undefined]);
  await w.run(() => manageMapping(ctxOf(w), "remove", "hb"));
  w.gh.state.installations = [];
  const said = await warned(() => w.kick("op", "101", "remove"));
  const left = said.filter((l) => /a removed mapping left/.test(l));
  assert.equal(left.length, 1, JSON.stringify(said));
  assert.match(left[0], /left 1 pull request open: \(no number\), /);
  assert.ok(!said.some((l) => l.includes("bikeshed/") || l.includes("deck")), `no file's name in the log: ${JSON.stringify(said)}`);
});

/** Make the pass die at its first move of a branch of Bikeshed's, `before` GitHub serves it or `after`. */
function dieAtMove(w, when) {
  let died = false;
  w.tap({
    [when]: (req, path) => {
      if (!died && req.method === "PATCH" && path.includes("/git/refs/heads/bikeshed/")) {
        died = true;
        throw new Error("the pass died");
      }
    },
  });
}

// --- A head written ahead that never landed, and a close that stops part way ---------------------------------

test("a commit written ahead whose move never happened, its copy since changed back, never reaches the branch", async () => {
  const w = world();
  const { agreed, first } = await opened(w);
  draft(w, "deck", "# Deck, a draft\n");
  let died = false;
  w.tap({
    before: (req, path) => {
      if (!died && req.method === "PATCH" && path.includes("/git/refs/heads/bikeshed/")) {
        died = true;
        throw new Error("the pass died");
      }
    },
  });
  await assert.rejects(w.kick("open", "deck", "open"));
  w.tap({});
  // The draft is discarded before the next pass, and a later version changes only b.txt.
  delete w.doc("deck").draft;
  w.clock += MIN;
  await w.kick();
  w.publish("deck", "hb", deck("# Deck, second\n", { "b.txt": "B, third\n" }));
  w.clock += MIN;
  await w.kick();
  const [last, ...rest] = above(w, "bikeshed/deck", agreed);
  assert.deepEqual(rest.map((c) => c.sha), [first], "built on the branch's head, the pending commit left aside");
  assert.deepEqual(filesOf(w, last.sha), { "README.md": README, "docs/deck/index.md": "# Deck, second\n", "docs/deck/b.txt": "B, third\n" }, "the discarded draft never comes back");
  assert.deepEqual([w.item("deck").pr.head, w.item("deck").pr.carried], [last.sha, { version: "v3" }]);
});

test("an update stopped before its move, by the live read or a person's push, leaves its record at the branch's head, and the document in its pull request", async () => {
  // A public repository: the document is made private once the commit is made.
  const w = world();
  const open = [{ folderId: "hb", visibility: "public", expiresAt: null }];
  Object.assign(w.gh.state.repos[7][0], { visibility: "public", private: false });
  Object.assign(w.store.get(CONN), { visibility: "public", private: false });
  Object.assign(w.store.get("folders/hb"), { visibility: "public", reach: open });
  const { first } = await opened(w);
  w.publish("deck", "hb", deck("# Deck, third\n", { "b.txt": "B\n" }));
  let flipped = false;
  w.tap({
    after: (req, path) => {
      if (!flipped && req.method === "POST" && path.endsWith("/git/commits")) {
        flipped = true;
        w.doc("deck").folderId = "plain";
      }
    },
  });
  w.gh.requests.length = 0;
  await w.kick();
  w.tap({});
  assert.ok(flipped);
  assert.deepEqual(moves(w), [], "the branch never moved");
  // The next loop of the same pass, the document out of the tree, closed its pull request: Bikeshed's own branch, at its last commit, went too.
  assert.deepEqual([pulls(w)[0].state, ours(w), w.item("deck")], ["closed", [], undefined]);

  // A person pushes to the branch once the commit is made: the move is refused, and the next pass builds on their push.
  const v = world();
  const on = await opened(v);
  v.publish("deck", "hb", deck("# Deck, third\n", { "b.txt": "B\n" }));
  let pushed = false;
  let theirs;
  /** The record and the marker as the next loop, which the refused move asked for, begins. */
  let between;
  v.tap({
    before: (req, path) => {
      if (pushed && between === undefined && req.method === "GET" && path.endsWith("/branches/main")) between = { head: v.item("deck").pr.head, carried: v.item("deck").pr.carried, said: said(v, "deck") };
    },
    after: (req, path) => {
      if (!pushed && req.method === "POST" && path.endsWith("/git/commits")) {
        pushed = true;
        v.push({ "docs/deck/notes.txt": "N\n" }, { branch: "bikeshed/deck" });
        theirs = v.gh.state.branches[101]["bikeshed/deck"].sha;
      }
    },
  });
  await v.kick();
  v.tap({});
  assert.ok(pushed);
  assert.deepEqual([between.head, between.carried], [on.first, { version: "v2" }], "its record names the head it had, not the commit that never moved");
  assert.deepEqual(between.said, { state: "conflict", reason: "changed-on-github", path: "docs/deck", detail: ["docs/deck/index.md"], pr: 1 }, "still in its pull request, the number said");
  // The next loop built on their push.
  const [mine] = above(v, "bikeshed/deck", on.agreed);
  assert.deepEqual([mine.parents, v.item("deck").pr.head, filesOf(v, mine.sha)["docs/deck/notes.txt"]], [[theirs], mine.sha, "N\n"]);
  assert.ok(first);
});

test("a close after a pass stopped between an update's commit and its move still deletes Bikeshed's own branch", async () => {
  const w = world();
  const { first } = await opened(w);
  w.publish("deck", "hb", deck("# Deck, third\n", { "b.txt": "B\n" }));
  let died = false;
  w.tap({
    before: (req, path) => {
      if (!died && req.method === "PATCH" && path.includes("/git/refs/heads/bikeshed/")) {
        died = true;
        throw new Error("the pass died");
      }
    },
  });
  await assert.rejects(w.kick());
  w.tap({});
  assert.deepEqual([w.gh.state.branches[101]["bikeshed/deck"].sha === first, typeof w.item("deck").pr.next], [true, "string"], "its commit written ahead, the branch where it was");
  await w.run(() => trashDocument(ctxOf(w), "deck"));
  w.clock += MIN;
  await w.kick();
  assert.deepEqual([pulls(w)[0].state, ours(w), w.item("deck").pr], ["closed", [], undefined]);

  // The move landed, and the pass died before its record caught up: the branch is at the commit written ahead, still Bikeshed's.
  const v = world();
  const on = await opened(v);
  v.publish("deck", "hb", deck("# Deck, third\n", { "b.txt": "B\n" }));
  dieAtMove(v, "after");
  await assert.rejects(v.kick());
  v.tap({});
  assert.deepEqual([v.item("deck").pr.head, v.gh.state.branches[101]["bikeshed/deck"].sha === v.item("deck").pr.next], [on.first, true]);
  await v.run(() => trashDocument(ctxOf(v), "deck"));
  v.clock += MIN;
  await v.kick();
  assert.deepEqual([pulls(v)[0].state, ours(v), v.item("deck").pr], ["closed", [], undefined]);
});

test("a close GitHub fails part way is finished by a later pass, saying it once, and every status is written meanwhile", async () => {
  const w = world();
  await opened(w);
  await w.run(() => trashDocument(ctxOf(w), "deck"));
  // GitHub fails the close itself, once the comment is made.
  let failing = true;
  const bad = { status: 502, headers: { "content-type": "application/json" }, body: JSON.stringify({ message: "bad gateway" }) };
  w.tap({ before: (req, path) => (failing && req.method === "PATCH" && path.endsWith("/pulls/1") ? bad : undefined) });
  await w.kick();
  assert.deepEqual([pulls(w)[0].state, pulls(w)[0].comments.length, w.item("deck").pr.number], ["open", 1, 1]);
  assert.deepEqual(said(w, "deck"), { state: "held", reason: "changed-on-github", path: "docs/deck", detail: ["docs/deck/index.md"] }, "the settle wrote its status");
  w.clock += MIN;
  await w.kick();
  assert.deepEqual([pulls(w)[0].state, pulls(w)[0].comments.length], ["open", 1], "tried again, said once");
  failing = false;
  w.clock += MIN;
  await w.kick();
  assert.deepEqual([pulls(w)[0].state, pulls(w)[0].comments.length, ours(w), w.item("deck").pr], ["closed", 1, [], undefined]);

  // GitHub failing the branch's deletion for now: the close is done, the branch left, and nothing is said again.
  const v = world();
  await opened(v);
  await v.run(() => trashDocument(ctxOf(v), "deck"));
  v.tap({ before: (req, path) => (req.method === "DELETE" && path.includes("/git/refs/heads/bikeshed/") ? { status: 502, headers: { "content-type": "application/json" }, body: JSON.stringify({ message: "bad gateway" }) } : undefined) });
  await v.kick();
  v.clock += MIN;
  await v.kick();
  v.tap({});
  assert.deepEqual([pulls(v)[0].state, pulls(v)[0].comments.length, ours(v), v.item("deck").pr], ["closed", 1, ["bikeshed/deck"], undefined]);
});

test("a pull request a person merged or closed before Bikeshed could gets no comment and no close, and is let go of, its document left in the Trash", async () => {
  const w = world();
  await opened(w);
  // Closed on GitHub, unseen by Bikeshed: no delivery yet.
  w.closePull(1);
  await w.run(() => trashDocument(ctxOf(w), "deck"));
  w.gh.requests.length = 0;
  await w.kick();
  assert.deepEqual([pulls(w)[0].comments, w.asked("PATCH", "/pulls/1").length], [[], 0], "never said or closed again");
  // Seen closed, it settles, but the document is in the Trash, changed in Bikeshed since it was carried: let go of, its branch deleted.
  assert.equal(w.item("deck").pr, undefined);
  assert.deepEqual(ours(w), []);
  assert.deepEqual([isTrashed(w.doc("deck")), w.doc("deck").currentVersion], [true, "v2"]);
});

test("a document restored while its close is under way is never said to be in that pull request again, and gets a new one", async () => {
  const w = world();
  await opened(w);
  await w.run(() => trashDocument(ctxOf(w), "deck"));
  let failing = true;
  const bad = { status: 502, headers: { "content-type": "application/json" }, body: JSON.stringify({ message: "bad gateway" }) };
  w.tap({ before: (req, path) => (failing && req.method === "PATCH" && path.endsWith("/pulls/1") ? bad : undefined) });
  await w.kick();
  assert.equal(w.item("deck").pr.closing, true, "its close begun");
  await w.run(() => restoreDocument(ctxOf(w), "deck"));
  failing = false;
  w.clock += MIN;
  await w.kick();
  w.tap({});
  assert.deepEqual([pulls(w)[0].state, pulls(w)[0].comments.length, said(w, "deck").state, said(w, "deck").pr], ["closed", 1, "conflict", undefined], "the close finished, and #1 is not said");
  w.clock += MIN;
  await w.kick();
  assert.deepEqual(pulls(w).map((p) => [p.number, p.state]), [[1, "closed"], [2, "open"]]);
  assert.equal(said(w, "deck").pr, 2);
});

// --- Round 2: what a commit written ahead came to, read from the branch; and waits that stay waits ------------------


test("a commit written ahead that added a file the copy has since dropped never reaches the branch", async () => {
  const w = world();
  const { agreed, first } = await opened(w);
  w.publish("deck", "hb", deck("# Deck, third\n", { "b.txt": "B\n", "c.txt": "C\n" }));
  dieAtMove(w, "before");
  await assert.rejects(w.kick());
  w.tap({});
  assert.equal(w.gh.state.branches[101]["bikeshed/deck"].sha, first);
  // The next version drops c.txt and keeps the rest of v3.
  w.publish("deck", "hb", deck("# Deck, third\n", { "b.txt": "B\n" }));
  w.clock += MIN;
  await w.kick();
  const [last, ...rest] = above(w, "bikeshed/deck", agreed);
  assert.deepEqual(rest.map((c) => c.sha), [first], "built on the branch's head, the pending commit left aside");
  assert.deepEqual(filesOf(w, last.sha), { "README.md": README, "docs/deck/index.md": "# Deck, third\n", "docs/deck/b.txt": "B\n" }, "c.txt, dropped in Bikeshed, never reaches the branch");
  assert.deepEqual([w.item("deck").pr.head, w.item("deck").pr.next, w.item("deck").pr.carried], [last.sha, undefined, { version: "v4" }]);
});

for (const when of ["before", "after"]) {
  test(`a taken pull request's carry after a rename, stopped ${when} its branch moved, puts GitHub's original back all the same, and its record carries only the document's copy (ruling 5a-R27)`, async () => {
    const w = world();
    w.push({ "docs/plan.md": "# Plan, on GitHub\n" });
    w.publish("plan", "hb", { title: "Plan", ...md("# Plan, in Bikeshed\n") });
    await w.pass();
    const opening = w.item("plan").pr;
    assert.deepEqual([opening.kind, opening.number, Object.keys(opening.paths)], ["taken", 1, ["docs/plan.md"]]);
    w.clock += MIN;
    w.doc("plan").fileName = "roadmap.md";
    dieAtMove(w, when);
    await assert.rejects(w.kick());
    w.tap({});
    w.clock += MIN;
    await w.kick();
    const [last] = above(w, "bikeshed/plan", opening.base);
    assert.deepEqual(filesOf(w, last.sha), { "README.md": README, "docs/plan.md": "# Plan, on GitHub\n", "docs/roadmap.md": "# Plan, in Bikeshed\n" }, "GitHub's plan.md as it was, the document's copy at its new name");
    const pr = w.item("plan").pr;
    assert.deepEqual([pr.head, pr.next, Object.keys(pr.paths)], [last.sha, undefined, ["docs/roadmap.md"]], "the record carries the document's copy alone");
  });
}

test("a taken pull request carried after a rename puts back what GitHub had where its branch started, not what GitHub has since: merged, GitHub's later edit stands (call 5)", async () => {
  // The start's blob, which GitHub's branch no longer holds: named by its SHA, never sent, so the merge sees the file untouched.
  const w = world();
  w.push({ "docs/plan.md": "# Plan, on GitHub\n" });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan, in Bikeshed\n") });
  await w.pass();
  const opening = w.item("plan").pr;
  w.clock += MIN;
  w.push({ "docs/plan.md": "# Plan, edited on GitHub since\n" });
  await w.kick();
  w.clock += MIN;
  w.doc("plan").fileName = "roadmap.md";
  await w.kick();
  const [last] = above(w, "bikeshed/plan", opening.base);
  assert.deepEqual(filesOf(w, last.sha), { "README.md": README, "docs/plan.md": "# Plan, on GitHub\n", "docs/roadmap.md": "# Plan, in Bikeshed\n" }, "the start's plan.md, the document's copy at its new name");
  assert.equal(w.asked("POST", "/git/blobs").length, 0, "nothing uploaded for it");
  w.gh.mergePull(101, 1, { method: "merge" });
  assert.deepEqual([w.files()["docs/plan.md"], w.files()["docs/roadmap.md"]], ["# Plan, edited on GitHub since\n", "# Plan, in Bikeshed\n"]);
});

test("a taken pull request carried after a rename puts GitHub's file back only where the branch still holds Bikeshed's: a person's edit there on the branch stays theirs (ruling 5a-R42)", async () => {
  const w = world();
  w.push({ "docs/plan.md": "# Plan, on GitHub\n" });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan, in Bikeshed\n") });
  await w.pass();
  const opening = w.item("plan").pr;
  w.push({ "docs/plan.md": "# Plan, as a person resolved it\n" }, { branch: "bikeshed/plan" });
  w.clock += MIN;
  w.doc("plan").fileName = "roadmap.md";
  await w.kick();
  const [last] = above(w, "bikeshed/plan", opening.base);
  assert.deepEqual(filesOf(w, last.sha), { "README.md": README, "docs/plan.md": "# Plan, as a person resolved it\n", "docs/roadmap.md": "# Plan, in Bikeshed\n" }, "their plan.md, the document's copy at its new name");
  assert.deepEqual(Object.keys(w.item("plan").pr.paths), ["docs/roadmap.md"]);
});

test("a move that landed before its record caught up is read from the branch: a draft discarded since is undone by the next pass", async () => {
  const w = world();
  const { agreed, first } = await opened(w);
  draft(w, "deck", "# Deck, a draft\n");
  dieAtMove(w, "after");
  await assert.rejects(w.kick("open", "deck", "open"));
  w.tap({});
  const [drafted] = above(w, "bikeshed/deck", agreed);
  assert.equal(filesOf(w, drafted.sha)["docs/deck/index.md"], "# Deck, a draft\n", "the draft's commit landed");
  assert.deepEqual([w.item("deck").pr.head, w.item("deck").pr.next, w.item("deck").pr.carried], [first, drafted.sha, { version: "v2" }], "its record never caught up");
  // The draft is discarded before the next pass: Bikeshed's copy is what the record says it carries, but not what the branch holds.
  delete w.doc("deck").draft;
  w.clock += MIN;
  await w.kick();
  const [undone, ...rest] = above(w, "bikeshed/deck", agreed);
  assert.deepEqual(rest.map((c) => c.sha), [drafted.sha, first]);
  assert.equal(filesOf(w, undone.sha)["docs/deck/index.md"], "# Deck, second\n", "the discarded draft is undone on the branch");
  assert.deepEqual([w.item("deck").pr.head, w.item("deck").pr.next, w.item("deck").pr.carried], [undone.sha, undefined, { version: "v2" }]);
});

test("after a crash that landed next, a person's rebase and a discarded draft, the next pass puts the version's bytes back on the branch", async () => {
  // 5a F5: the commit written ahead for the draft landed before its record caught up, and a person then rebased the branch, the same
  // tree under a commit that no longer descends from it. The draft is discarded before the next pass. What the branch holds decides
  // what the pull request carried, never ancestry (decision 7): the draft's page is there, so the next pass puts the version's back.
  const w = world();
  const { agreed, first } = await opened(w);
  draft(w, "deck", "# Deck, a draft\n");
  dieAtMove(w, "after");
  await assert.rejects(w.kick("open", "deck", "open"));
  w.tap({});
  const next = w.item("deck").pr.next;
  assert.equal(w.gh.state.branches[101]["bikeshed/deck"].sha, next, "the draft's commit landed");
  const landed = w.gh.state.commits[`101:${next}`];
  const rebased = "f".repeat(40);
  w.gh.state.commits[`101:${rebased}`] = { ...landed, parents: [w.gh.state.commits[`101:${first}`].parents[0]], message: "Rebased" };
  w.gh.state.branches[101]["bikeshed/deck"] = { ...w.gh.state.branches[101]["bikeshed/deck"], sha: rebased, tree: landed.tree };
  delete w.doc("deck").draft;
  w.clock += MIN;
  await w.kick();
  const [put, ...rest] = above(w, "bikeshed/deck", agreed);
  assert.deepEqual(rest.map((c) => c.sha), [rebased], "one commit on the person's rebase, never forced");
  assert.equal(filesOf(w, put.sha)["docs/deck/index.md"], "# Deck, second\n", "the discarded draft is undone on the branch");
  assert.deepEqual([w.item("deck").pr.head, w.item("deck").pr.next, w.item("deck").pr.carried], [put.sha, undefined, { version: "v2" }]);
});

test("a landed next a person changed on top of before its record caught up: the person's change stays, and nothing of it is written again", async () => {
  // The branch descends from the commit written ahead, so every path it changed counts as carried, whatever a person put there since:
  // Bikeshed's copy is what it carried, and the person's page on top is theirs (decision 7, call 5).
  const w = world();
  const { agreed, first } = await opened(w);
  draft(w, "deck", "# Deck, a draft\n");
  dieAtMove(w, "after");
  await assert.rejects(w.kick("open", "deck", "open"));
  w.tap({});
  const next = w.item("deck").pr.next;
  w.push({ "docs/deck/index.md": "# Deck, the person's\n" }, { branch: "bikeshed/deck" });
  const theirs = w.gh.state.branches[101]["bikeshed/deck"].sha;
  w.clock += MIN;
  await w.kick();
  assert.deepEqual(above(w, "bikeshed/deck", agreed).map((c) => c.sha), [theirs, next, first], "no commit over the person's");
  assert.equal(filesOf(w, theirs)["docs/deck/index.md"], "# Deck, the person's\n");
  const pr = w.item("deck").pr;
  assert.deepEqual([pr.head, pr.next, pr.carried.draft !== undefined], [next, undefined, true], "its record caught up, the draft carried");
});

test("a draft whose page Storage lacks: the pull request carries the version, the document stays held editing, and nothing else in the pass waits", async () => {
  // Decision 9: such a draft is carried by nothing, and recovering it is the editor's business. Deck has a version to carry, so its
  // pull request carries that version alone; Plan has nothing but the draft against GitHub's edit, so it waits editing, as any draft
  // with nothing to carry does, pass after pass; and Notes, changed in the same pass, goes to GitHub all the same.
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("notes", "hb", { title: "Notes", ...md("# Notes\n") });
  await bothSides(w);
  w.push({ "docs/plan.md": "# Plan, on GitHub\n" });
  for (const id of ["deck", "plan"]) {
    const prefix = draft(w, id, `# ${id}, a draft\n`);
    w.bucket.objects.delete(`${prefix}/index.md`);
  }
  w.publish("notes", "hb", md("# Notes, second\n"));
  for (let i = 0; i < 2; i++) {
    await w.pass();
    assert.deepEqual([pulls(w).length, w.item("deck").pr.carried, said(w, "deck").state, said(w, "deck").pr], [1, { version: "v2" }, "conflict", 1], `pass ${i + 1}: the version alone carried`);
    assert.equal(filesOf(w, w.item("deck").pr.head)["docs/deck/index.md"], "# Deck, second\n");
    assert.deepEqual([said(w, "plan").state, said(w, "plan").reason, w.item("plan").pr], ["held", "editing", undefined], `pass ${i + 1}: plan waits editing`);
    assert.equal(w.files()["docs/notes.md"], "# Notes, second\n", `pass ${i + 1}: nothing else waits`);
    w.clock += MIN;
  }
});

test("GitHub refusing for good to show a pull request Bikeshed is closing is no reason to stop: the close goes on, and every status is written", async () => {
  const w = world();
  await opened(w);
  await w.run(() => trashDocument(ctxOf(w), "deck"));
  const forbid = { status: 403, headers: { "content-type": "application/json" }, body: JSON.stringify({ message: "Resource not accessible by integration" }) };
  w.tap({ before: (req, path) => (req.method === "GET" && path.endsWith("/pulls/1") ? forbid : undefined) });
  await w.kick();
  w.tap({});
  assert.deepEqual([pulls(w)[0].state, pulls(w)[0].comments.length, ours(w), w.item("deck").pr], ["closed", 1, [], undefined]);
  assert.deepEqual(said(w, "deck"), { state: "held", reason: "changed-on-github", path: "docs/deck", detail: ["docs/deck/index.md"] });
});

test("a wait GitHub asks for in a close is kept on the connection and nothing more is asked of GitHub, the statuses written first", async () => {
  const w = world();
  await opened(w);
  await w.run(() => trashDocument(ctxOf(w), "deck"));
  const limited = { status: 429, headers: { "content-type": "application/json", "retry-after": "600" }, body: JSON.stringify({ message: "slow down" }) };
  let at = -1;
  w.tap({
    before: (req, path) => {
      if (at < 0 && req.method === "PATCH" && path.endsWith("/pulls/1")) {
        at = w.gh.requests.length;
        return limited;
      }
      return undefined;
    },
  });
  w.gh.requests.length = 0;
  await assert.rejects(w.kick(), (e) => e?.status === 429);
  w.tap({});
  assert.ok(at >= 0);
  assert.ok((w.conn().retryAt?.toMillis?.() ?? 0) > w.clock, "the wait is kept");
  assert.deepEqual(w.gh.requests.slice(at).map((r) => `${r.method} ${r.path}`), [], "nothing asked after it");
  assert.deepEqual(said(w, "deck"), { state: "held", reason: "changed-on-github", path: "docs/deck", detail: ["docs/deck/index.md"] }, "the statuses written");
  assert.equal(w.item("deck").pr.closing, true, "its close goes on once the wait is over");
});

test("a removal GitHub fails for now holds up only itself: the other mappings sync, and the pass is tried again", async () => {
  const w = world({ maps: ["hb", "ben"] });
  w.publish("ideas", "ben-notes", { title: "Ideas", by: "ben", ...md("# Ideas\n") });
  await opened(w);
  await w.run(() => manageMapping(ctxOf(w), "remove", "hb"));
  w.gh.state.fail["/repositories/101/issues/1/comments"] = 502;
  w.publish("ideas", "ben-notes", { by: "ben", ...md("# Ideas, second\n") });
  await assert.rejects(w.kick("op", "101", "remove"));
  assert.equal(w.files()["ben/ideas.md"], "# Ideas, second\n", "the other mapping sent");
  assert.deepEqual([w.mapping("hb")?.state, w.item("deck")?.pr?.number, pulls(w)[0].state], ["removing", 1, "open"], "the removal waits");
  delete w.gh.state.fail["/repositories/101/issues/1/comments"];
  w.clock += MIN;
  await w.kick("op", "101", "remove");
  assert.deepEqual([w.mapping("hb"), pulls(w)[0].state, pulls(w)[0].comments.length], [undefined, "closed", 1]);
});

test("a removal whose close GitHub refuses for good goes ahead, and says which pull request it left open", async () => {
  const w = world();
  await opened(w);
  await w.run(() => manageMapping(ctxOf(w), "remove", "hb"));
  // An archived repository: GitHub refuses every write for good.
  const readOnly = { status: 403, headers: { "content-type": "application/json" }, body: JSON.stringify({ message: "Repository was archived so is read-only." }) };
  w.tap({ before: (req, path) => (req.method !== "GET" && (path.endsWith("/pulls/1") || path.endsWith("/issues/1/comments") || path.includes("/git/refs/heads/bikeshed/")) ? readOnly : undefined) });
  const said = await warned(() => w.kick("op", "101", "remove"));
  w.tap({});
  assert.deepEqual([w.mapping("hb"), pulls(w)[0].state], [undefined, "open"]);
  assert.ok(said.some((l) => /left 1 pull request open/.test(l) && l.includes("#1")), `it says which: ${JSON.stringify(said)}`);
});

// --- Seeing what GitHub made of a pull request (call 6) --------------------------------------

test("while a pull request is open, each loop lists those open once, and reads alone only one the list leaves out; with none open, none is asked", async () => {
  const w = world();
  w.publish("notes", "hb", { title: "Notes", ...md("# Notes\n") });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  const listed = () => w.gh.requests.filter((r) => r.method === "GET" && r.path.startsWith("/repositories/101/pulls?"));
  const alone = (n) => w.gh.requests.filter((r) => r.method === "GET" && r.path === `/repositories/101/pulls/${n}`);
  assert.equal(listed().length + alone(1).length, 0, "no pull request, so none is asked for");
  w.push({ "docs/plan.md": "# Plan, on GitHub\n", "docs/notes.md": "# Notes, on GitHub\n" });
  w.publish("plan", "hb", md("# Plan, in Bikeshed\n"));
  w.publish("notes", "hb", md("# Notes, in Bikeshed\n"));
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(pulls(w).map((p) => [p.number, p.head]), [[1, "bikeshed/notes"], [2, "bikeshed/plan"]]);
  // Both open: one list a loop, and neither read alone.
  w.gh.requests.length = 0;
  w.clock += MIN;
  await w.kick();
  assert.deepEqual(listed().map((r) => new URL(r.url).search), ["?state=open&base=main&per_page=100"]);
  assert.deepEqual([alone(1).length, alone(2).length], [0, 0]);
  // One closed: the list leaves it out, so it alone is read, marked, and settled by the next loop, which reads it once more.
  w.closePull(1);
  w.gh.requests.length = 0;
  w.clock += MIN;
  await w.kick();
  assert.deepEqual([alone(1).length, alone(2).length], [2, 0], "read by the pulls step, then by ingest before it settles");
  assert.equal(w.doc("notes").currentVersion, "v3", "settled");
  assert.equal(w.item("notes").pr, undefined);
  assert.equal(w.item("plan").pr.number, 2);
});

test("a close Bikeshed began is its own when GitHub has it closed: never settled as a person's or a bot's, the closer kept for it ignored", async () => {
  const w = world();
  await opened(w);
  await w.run(() => trashDocument(ctxOf(w), "deck"));
  // GitHub closes it, then fails the answer: the close stays begun, `closing` kept, and the webhook keeps the App as its closer.
  let failing = true;
  const bad = { status: 502, headers: { "content-type": "application/json" }, body: JSON.stringify({ message: "bad gateway" }) };
  w.tap({ after: (req, path) => (failing && req.method === "PATCH" && path.endsWith("/pulls/1") ? bad : undefined) });
  await w.kick();
  failing = false;
  w.tap({});
  assert.deepEqual([pulls(w)[0].state, w.item("deck").pr.closing], ["closed", true]);
  w.conn().closers = { 1: { login: "bikeshed-app[bot]", bot: true, at: Date.parse(pulls(w)[0].closedAt) } };
  await w.run(() => restoreDocument(ctxOf(w), "deck"));
  w.clock += MIN;
  await w.kick();
  assert.equal(w.doc("deck").currentVersion, "v2", "GitHub's copy never came in");
  assert.deepEqual([pulls(w)[0].comments.length, ours(w)], [1, []], "the close finished, said once");
  w.clock += MIN;
  await w.kick();
  assert.deepEqual(pulls(w).map((p) => [p.number, p.state]), [[1, "closed"], [2, "open"]]);
  assert.equal(w.doc("deck").currentVersion, "v2");
});

test("a mapping removed while a pull request waits to settle deletes its branch, settles nothing and says nothing", async () => {
  // Held for a pending suggestion, the pull request a person closed waits to settle when the folder's connection is removed.
  const w = world();
  await opened(w);
  w.store.set("docs/deck/versions/v2/annotations/s1", { resolved: false, suggestion: { state: "pending" }, anchor: { exact: "Deck" } });
  w.closePull(1);
  await w.kick();
  assert.deepEqual([said(w, "deck").reason, w.item("deck").pr.closed.merged, ours(w)], ["suggestion", false, ["bikeshed/deck"]]);
  w.gh.requests.length = 0;
  await w.run(() => manageMapping(ctxOf(w), "remove", "hb"));
  for (let i = 0; i < 3 && w.mapping("hb"); i++) {
    w.clock += MIN;
    await w.kick("op", "101", "remove");
  }
  assert.equal(w.mapping("hb"), undefined, "removed");
  assert.deepEqual([ours(w), pulls(w)[0].comments, w.asked("PATCH", "/pulls/1").length], [[], [], 0], "its branch deleted, never commented on or closed again");
  assert.equal(w.doc("deck").currentVersion, "v2", "nothing settled");
});

test("a loop in which GitHub can't say which pull requests are open carries none further, and says each one's number", async () => {
  // One may have closed: what it carries must stay what it held when it did, so a draft saved since waits for a loop that can read.
  const w = world();
  const { agreed, first } = await opened(w);
  draft(w, "deck", "# Deck, a draft\n");
  let failing = true;
  const bad = { status: 502, headers: { "content-type": "application/json" }, body: JSON.stringify({ message: "bad gateway" }) };
  w.tap({ before: (req, path) => (failing && req.method === "GET" && path === "/repositories/101/pulls" ? bad : undefined) });
  await w.kick();
  assert.deepEqual([above(w, "bikeshed/deck", agreed).map((c) => c.sha), w.item("deck").pr.carried], [[first], { version: "v2" }], "carried no further");
  assert.equal(said(w, "deck").pr, 1);
  failing = false;
  w.clock += MIN;
  await w.kick();
  assert.equal(above(w, "bikeshed/deck", agreed).length, 2, "carried once GitHub could say");
});

test("a taken pull request closed inside the grace holds the send, so a rename made meanwhile isn't sent beside GitHub's copy", async () => {
  // Seeds 96000249 and 97000169: a person deletes the branch of a never-sent document's taken pull request, which closes it with no
  // webhook, and the document is renamed in Bikeshed. Until GitHub can say who closed it, it is read as open (call 6, decision 5).
  const w = world();
  w.push({ "docs/plan.md": "# Plan, on GitHub\n" });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan, in Bikeshed\n") });
  await w.pass();
  assert.deepEqual([w.item("plan").pr.kind, w.item("plan").pr.number], ["taken", 1]);
  w.clock += MIN;
  w.deleteBranch("bikeshed/plan", { delivered: false });
  w.doc("plan").fileName = "roadmap.md";
  await w.kick();
  assert.equal(pulls(w)[0].state, "closed");
  assert.deepEqual([w.item("plan").pr.closed?.merged, w.item("plan").pr.closing], [false, undefined], "seen closed, not yet settled");
  assert.deepEqual([w.files()["docs/plan.md"], w.files()["docs/roadmap.md"]], ["# Plan, on GitHub\n", undefined], "nothing sent beside GitHub's copy");
  assert.deepEqual([said(w, "plan").state, said(w, "plan").reason, said(w, "plan").pr], ["conflict", "taken-on-github", 1]);
  // Past the grace, a person's close: let go of, the document renamed since, GitHub's file is its record's, and a new pull request
  // carries the rename, so GitHub never has it twice (decision 4).
  w.clock += 3 * MIN;
  await w.kick();
  assert.deepEqual([w.files()["docs/plan.md"], w.files()["docs/roadmap.md"]], ["# Plan, on GitHub\n", undefined]);
  const rec = w.item("plan");
  assert.deepEqual([rec.path, rec.paths, rec.version], ["docs/plan.md", { "docs/plan.md": UNAGREED }, null]);
  assert.deepEqual(pulls(w).map((p) => [p.number, p.state]), [[1, "closed"], [2, "open"]]);
  assert.deepEqual([rec.pr.number, rec.pr.kind, Object.keys(rec.pr.paths)], [2, "changed", ["docs/roadmap.md"]]);
});
