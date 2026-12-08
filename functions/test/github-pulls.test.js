// SPDX-License-Identifier: Apache-2.0
// The pulls step: each conflict a loop planned, carried in a pull request of Bikeshed's on a branch of its own (SPEC §27).

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const { useWorldEnv, world, md, gitSha, CONN, MIN, README } = require("./github-world.js");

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
      "deck.md changed in Bikeshed and on main since the two last agreed, so Bikeshed put its copy here instead of over yours.",
      "",
      "- **Merge** to keep Bikeshed's changes. Resolve any conflicts here first: what you merge becomes the next version in Bikeshed.",
      "- **Close** to keep the copy on main. It becomes the next version in Bikeshed.",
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
  assert.deepEqual(w.mapping("hb").attention, [{ docId: "deck", state: "conflict", reason: "changed-on-github", path: "docs/deck", detail: ["docs/deck/index.md"], pr: 1 }]);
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
  assert.match(pulls(w)[0].body, /It becomes the next version in Bikeshed, and the edits not yet published there that this carries are dropped\./);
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
      "plan.md is new in Bikeshed, and main has a file of the same name, so Bikeshed put its copy here instead of over it.",
      "",
      "- **Merge** to make Bikeshed's copy the file. What you merge becomes the next version in Bikeshed.",
      "- **Close** to keep the file on main. It becomes the document's next version in Bikeshed.",
      "",
      "To keep both, rename the file on main, then close this.",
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
  assert.equal(w.gh.state.branches[101]["bikeshed/deck"].sha, agreed, "nothing on its branch");
  // Every commit GitHub holds, one no branch names included: GitHub serves any of them by its SHA, and none carries Bikeshed's copy.
  const commits = Object.entries(w.gh.state.commits).filter(([k]) => k.startsWith("101:"));
  assert.ok(commits.every(([, c]) => w.files(c.tree)["docs/deck/index.md"] !== "# Deck, second\n"), "the copy is never carried");
  // Out of the tree now, its files leave the branch; its record keeps the pull request alone, naming no file, for whatever closes it.
  assert.equal(w.files()["docs/deck/index.md"], undefined);
  const rec = w.item("deck");
  assert.deepEqual([rec.paths, rec.version, rec.pr.branch, rec.pr.head], [{}, null, "bikeshed/deck", undefined]);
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
