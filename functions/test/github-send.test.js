// SPDX-License-Identifier: Apache-2.0
// Sending a pass's changes to GitHub: one commit made by the App, a write-ahead record, the lease and the repository's visibility checked before the branch moves, and each item's status (SPEC §27).

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createHash, randomBytes } = require("node:crypto");
const { Timestamp } = require("firebase-admin/firestore");
const { fakeFirestore, withFakeAdmin, invoke } = require("./fakes.js");
const { fakeGithub } = require("./github-fake.js");
const { setTransport } = require("../lib/lib/github/client.js");
const { connectionId, pathId } = require("../lib/lib/github/ids.js");
const http = require("../lib/index.js");
const { useWorldEnv, world, fakeBucket, md, html, gitSha, sha256, GIT, C, CONN, T0, MIN, at, grants, owned, folder, ROOT, IN, mapping, REPO, ANA, account, README, BASE, TREE0 } = require("./github-world.js");

/** Required when a test runs, so a missing module fails the tests that use it and not the whole file. */
const reconcile = () => require("../lib/lib/github/reconcile.js");

useWorldEnv();

/** Five documents in two folders, all Ana's. */
function fiveDocs(w) {
  w.publish("welcome", "hb", { title: "Welcome", ...md("# Welcome\n\nHello.\n") });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("setup", "guides", { title: "Setup", ...md("# Setup\n") });
  w.publish("deploy", "guides", { title: "Deploy", ...html("<!doctype html><title>Deploy</title>\n") });
  w.publish("notes", "guides", { title: "Notes", ...md("# Notes on notes\n") });
}

const FIVE = {
  "README.md": README,
  "docs/Guides/deploy.html": "<!doctype html><title>Deploy</title>\n",
  "docs/Guides/notes.md": "# Notes on notes\n",
  "docs/Guides/setup.md": "# Setup\n",
  "docs/plan.md": "# Plan\n",
  "docs/welcome.md": "# Welcome\n\nHello.\n",
};

const stateOf = (w, id) => {
  const s = w.doc(id).sync ?? {};
  return [s.state, s.reason, s.path];
};

// --- The first export -------------------------------------------------------------

test("a first export of five documents in two folders is one commit by the App, with exactly their paths and bytes, and its subject and body", async () => {
  const w = world();
  fiveDocs(w);
  assert.deepEqual(await w.pass(), { outcome: "done", loops: 1 });
  const commits = w.commits();
  assert.equal(commits.length, 2, "one commit on top of the first");
  const [made] = commits;
  assert.deepEqual(made.parents, [BASE]);
  assert.deepEqual(w.files(), FIVE);
  assert.equal(made.message, [
    "Update 5 files in docs",
    "",
    "- docs/Guides/deploy.html: added by Ana K",
    "- docs/Guides/notes.md: added by Ana K",
    "- docs/Guides/setup.md: added by Ana K",
    "- docs/plan.md: added by Ana K",
    "- docs/welcome.md: added by Ana K",
  ].join("\n"));
  assert.equal(made.authorSent, false, "no author: GitHub signs it as the App");
  assert.equal(made.committerSent, false, "no committer");
  const [sent] = w.asked("POST", "/git/commits");
  assert.deepEqual(Object.keys(sent.json).sort(), ["message", "parents", "tree"]);
  const [moved] = w.asked("PATCH", "/git/refs/heads/main");
  assert.deepEqual(moved.json, { sha: made.sha, force: false });

  // What was agreed, written after the branch moved.
  const rec = w.item("welcome");
  assert.equal(rec.root, "hb");
  assert.equal(rec.path, "docs/welcome.md");
  assert.deepEqual(rec.paths, { "docs/welcome.md": gitSha("# Welcome\n\nHello.\n") });
  assert.equal(rec.version, "v1");
  assert.equal(rec.commit, made.sha);
  assert.equal(rec.at.toMillis(), T0);
  assert.deepEqual(rec.gitOf, { [sha256("# Welcome\n\nHello.\n")]: { gitSha: gitSha("# Welcome\n\nHello.\n"), text: true } }, "the page alone: its rendering is never sent");
  assert.equal(w.items().length, 5);
  assert.equal(w.conn().headSha, made.sha);
  assert.equal(w.conn().pending, undefined);
  // Each document's name, seeded once, and its status, neither moving updatedAt.
  assert.deepEqual(["welcome", "plan", "setup", "deploy", "notes"].map((id) => w.doc(id).fileName), ["welcome.md", "plan.md", "setup.md", "deploy.html", "notes.md"]);
  for (const id of ["welcome", "plan", "setup", "deploy", "notes"]) {
    const s = w.doc(id).sync;
    assert.equal(s.state, "synced", id);
    assert.equal(s.reason, undefined, id);
    assert.equal(s.at.toMillis(), T0, id);
    assert.deepEqual([s.root, s.conn], ["hb", C], id);
    assert.ok(w.doc(id).updatedAt.isEqual(at), `${id} reads as updated`);
  }
  assert.equal(w.doc("setup").sync.path, "docs/Guides/setup.md");
  // Each file was read once: hashed, and its bytes kept for the commit.
  assert.equal(w.bucket.downloads.length, 5);
});

test("a second pass with nothing new sends nothing and writes nothing, not even a status time", async () => {
  const w = world();
  fiveDocs(w);
  await w.pass();
  const before = JSON.stringify([...w.store.entries()].filter(([p]) => !p.startsWith("githubKicks/") && p !== CONN).sort());
  w.gh.requests.length = 0;
  w.bucket.downloads.length = 0;
  w.clock += 5 * MIN;
  await w.pass();
  assert.deepEqual(w.gh.requests.filter((r) => r.method !== "GET").map((r) => r.path), [], "no write to GitHub, and the token was kept");
  assert.equal(w.commits().length, 2);
  assert.equal(JSON.stringify([...w.store.entries()].filter(([p]) => !p.startsWith("githubKicks/") && p !== CONN).sort()), before, "no record, status or name changed");
  assert.equal(w.bucket.downloads.length, 0, "every git SHA came from the cache");
});

test("a document titled like a folder beside it yields its name, and folders keep theirs", async () => {
  const w = world();
  w.publish("g", "hb", { title: "Guides", ...md("# Guides, the document\n") });
  w.publish("s", "guides", { title: "Setup", ...md("# Setup\n") });
  await w.pass();
  assert.equal(w.doc("g").fileName, "guides-2.md");
  assert.equal(w.files()["docs/guides-2.md"], "# Guides, the document\n");
  assert.equal(w.files()["docs/Guides/setup.md"], "# Setup\n");
});

test("a folder whose name won't work on every computer, raced past the checks, keeps everything beneath it at home, and the rest goes", async () => {
  const w = world();
  w.store.set("folders/q1", folder("q1", "Q1: plans", "hb", ["hb"], "ana", { sync: IN("hb") }));
  w.publish("q", "q1", { title: "Q", ...md("# Q\n") });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "docs/plan.md"]);
  assert.deepEqual(stateOf(w, "q"), ["refused", "folder-name", "docs/Q1: plans/q.md"]);
  assert.deepEqual(w.mapping("hb").attention, [{ docId: "q", state: "refused", reason: "folder-name", path: "docs/Q1: plans/q.md", detail: ["docs/Q1: plans"] }], "the attention entry names the folder at fault, not only the document's path");
  assert.equal(w.item("q"), undefined, "nothing agreed for it");
});

// --- Review Focus 1: a crash on either side of moving the branch ---------------------

test("Review Focus 1: a crash after the commit but before the branch moves leaves no second commit when the pass is retried", async () => {
  const w = world();
  fiveDocs(w);
  w.gh.state.fail["/repositories/101/git/refs/"] = 502;
  await assert.rejects(w.pass(), (e) => e.name === "GithubError" && !e.permanent);
  assert.equal(w.head().sha, BASE, "the branch did not move");
  assert.equal(typeof w.conn().pending?.commit, "string", "the write-ahead record names the commit");
  assert.equal(w.items().length, 0, "nothing is agreed before the branch moves");
  delete w.gh.state.fail["/repositories/101/git/refs/"];
  w.clock += MIN;
  await w.pass();
  const commits = w.commits();
  assert.equal(commits.length, 2, "exactly one commit on the branch");
  assert.deepEqual(w.files(), FIVE);
  assert.equal(w.conn().pending, undefined);
  assert.equal(w.items().length, 5);
  for (const id of ["welcome", "plan", "setup", "deploy", "notes"]) assert.equal(w.doc(id).sync.state, "synced", id);
});

test("Review Focus 1: a crash after the branch moves but before the records are written is settled by the next cycle from the write-ahead record", async () => {
  const w = world();
  fiveDocs(w);
  let lost = false;
  w.tap({
    after: (req) => {
      if (req.method === "PATCH" && !lost) {
        lost = true;
        // The branch moved; the answer never arrived.
        throw new TypeError("fetch failed", { cause: Object.assign(new Error("other side closed"), { code: "UND_ERR_SOCKET" }) });
      }
    },
  });
  await assert.rejects(w.pass(), (e) => e.name === "GithubError" && !e.permanent);
  const moved = w.head().sha;
  assert.notEqual(moved, BASE);
  assert.equal(w.conn().pending.commit, moved);
  assert.equal(w.items().length, 0);
  // Before the next pass, a new version: only what the write-ahead record says lets it be sent rather than held.
  w.publish("plan", "hb", md("# Plan, second\n"));
  w.clock += MIN;
  await w.pass();
  const [next, first] = w.commits();
  assert.equal(first.sha, moved, "the commit that landed is kept, and not made again");
  assert.equal(next.message, "Update docs/plan.md\n\n- docs/plan.md: updated by Ana K");
  assert.equal(w.files()["docs/plan.md"], "# Plan, second\n");
  assert.equal(w.conn().pending, undefined);
  assert.equal(w.conn().headSha, next.sha);
  assert.equal(w.items().length, 5);
  assert.equal(w.item("welcome").commit, moved, "the records the crash left out name the commit that carried them");
  assert.equal(w.item("plan").commit, next.sha);
  assert.equal(w.item("plan").version, "v2");
  for (const id of ["welcome", "plan", "setup", "deploy", "notes"]) assert.equal(w.doc(id).sync.state, "synced", id);
});

test("a commit found landed after a crash names each version it carried, as the pass that made it would have", async () => {
  const w = world();
  fiveDocs(w);
  let lost = false;
  w.tap({
    after: (req) => {
      if (req.method === "PATCH" && !lost) {
        lost = true;
        throw new TypeError("fetch failed", { cause: Object.assign(new Error("other side closed"), { code: "UND_ERR_SOCKET" }) });
      }
    },
  });
  await assert.rejects(w.pass(), (e) => e.name === "GithubError" && !e.permanent);
  const moved = w.head().sha;
  assert.deepEqual(w.conn().pending.items.map((i) => [i.docId, i.carried]), FIVE_IDS.slice().sort().map((id) => [id, true]), "the write-ahead record says which it carried");
  for (const id of FIVE_IDS) assert.equal(w.store.get(`docs/${id}/versions/v1`).github, undefined, id);
  w.clock += MIN;
  await w.pass();
  assert.equal(w.conn().pending, undefined);
  for (const id of FIVE_IDS) assert.deepEqual(w.store.get(`docs/${id}/versions/v1`).github, { commit: moved, conn: C }, id);
});

/** Stop the instance once a transaction that writes item records has committed, the first time only: the next step never runs. */
function stopsAfterTheRecords(w) {
  const real = w.db.runTransaction.bind(w.db);
  let stopped = false;
  w.db.runTransaction = async (fn, opts) => {
    let records = false;
    const out = await real(async (tx) => {
      const set = tx.set;
      tx.set = (ref, ...rest) => {
        if (ref.path.includes("/items/")) records = true;
        return set(ref, ...rest);
      };
      return fn(tx);
    }, opts);
    if (records && !stopped) {
      stopped = true;
      throw new Error("the instance stopped");
    }
    return out;
  };
}

const STAMP_DEATHS = [
  ["the pass that made the commit", async () => {}],
  ["the pass that settles its write-ahead record", diesAfterTheBranchMoves],
];
for (const [label, before] of STAMP_DEATHS) {
  test(`a pass dying after its records are written still leaves every version it sent stamped with its commit: ${label}`, async () => {
    const w = world();
    fiveDocs(w);
    await before(w);
    stopsAfterTheRecords(w);
    w.clock += MIN;
    await assert.rejects(w.pass(), /the instance stopped/);
    const moved = w.head().sha;
    assert.equal(w.items().length, 5, "the records were written");
    assert.equal(w.conn().pending, undefined, "and the write-ahead record went with them");
    for (const id of FIVE_IDS) assert.equal(w.store.get(`docs/${id}/versions/v1`).github?.commit, moved, `${id}: stamped before the record that could have said so went`);
    w.clock += MIN;
    await w.pass();
    assert.equal(w.head().sha, moved, "nothing more to send");
    for (const id of FIVE_IDS) assert.equal(w.store.get(`docs/${id}/versions/v1`).github?.commit, moved, id);
  });
}

/** A second connection, to another repository of Ana's, `ana-gh/site` (202) on `main`, holding her folder Site at `site`. */
function siteRepo(w) {
  const C2 = connectionId(202, "main");
  w.gh.state.repos[7].push({ ...REPO(), id: 202, full_name: "ana-gh/site" });
  w.gh.state.branches[202] = { main: { sha: BASE, tree: TREE0 } };
  w.gh.state.trees[`202:${TREE0}`] = { tree: [{ path: "README.md", mode: "100644", type: "blob", sha: gitSha(README) }] };
  w.gh.state.blobs[`202:${gitSha(README)}`] = Buffer.from(README).toString("base64");
  w.gh.state.commits[`202:${BASE}`] = { message: "Initial commit", tree: TREE0, parents: [] };
  w.store.set(`githubConnections/${C2}`, { repoId: 202, repoFullName: "ana-gh/site", private: true, visibility: "private", branch: "main", installationId: 7, state: "active", createdAt: at, claimsVersion: 1 });
  w.store.set(`githubConnections/${C2}/mappings/site`, mapping("ana", "site"));
  w.store.set(`githubPaths/${pathId(202, "main", "site")}`, { conn: C2, repoId: 202, branch: "main", path: "site", folderId: "site" });
  w.store.set("folders/site", folder("site", "Site", null, [], "ana", { sync: { ...ROOT("site", "site"), conn: C2, repo: "ana-gh/site" } }));
  const head = () => w.gh.state.branches[202].main.sha;
  const files = () => Object.fromEntries(w.gh.state.trees[`202:${w.gh.state.branches[202].main.tree}`].tree.filter((e) => e.type !== "tree").map((e) => [e.path, Buffer.from(w.gh.state.blobs[`202:${e.sha}`], "base64").toString("utf8")]));
  const pass2 = () => w.run(() => reconcile().runPass(w.db, C2, { bucket: w.bucket, now: () => w.clock, sleep: async () => {} }));
  return { C2, head, files, pass2 };
}

test("a version records the connection it was sent through, and History doesn't link its commit to another repository after the document moves to that repository's mapping", async () => {
  const w = world();
  const site = siteRepo(w);
  /** No version names a repository: every reader of a version reads it, the document's marker names only the connection's id. */
  const namesNoRepository = () => {
    for (const [k, v] of w.store.entries()) if (/^docs\/[^/]+\/versions\//.test(k) && v.github) assert.deepEqual(Object.keys(v.github).sort(), ["commit", "conn"], k);
  };
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  const sent = w.head().sha;
  assert.deepEqual(w.store.get("docs/plan/versions/v1").github, { commit: sent, conn: C }, "a Bikeshed commit names the connection it went through");
  assert.equal(w.doc("plan").sync.conn, C, "the same id the document's marker carries");
  // GitHub's edit comes in as v2, naming the connection it came through.
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  const theirs = w.head().sha;
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(w.store.get("docs/plan/versions/v2").github, { commit: theirs, conn: C }, "so does a version GitHub's commit made");
  // So does a document new on GitHub.
  w.push({ "docs/ideas.md": "# Ideas\n" });
  const arrived = w.head().sha;
  w.clock += MIN;
  await w.pass();
  const ideas = [...w.store.entries()].find(([k, v]) => k.startsWith("docs/") && !k.includes("/", 5) && v.fileName === "ideas.md");
  assert.ok(ideas, "the new file came in");
  assert.deepEqual(w.store.get(`${ideas[0]}/versions/v1`).github, { commit: arrived, conn: C });
  // Moved to Site, synced with another repository: there v2 goes again, and keeps the connection its commit went through, which is no
  // longer the document's, so History shows that commit unlinked.
  const d = w.doc("plan");
  d.folderId = "site";
  d.sync = { root: "site", conn: site.C2 };
  w.clock += MIN;
  await w.pass();
  await site.pass2();
  assert.equal(site.files()["site/plan.md"], "# Plan, edited on GitHub\n", "it went to Site's repository");
  assert.equal(w.files()["docs/plan.md"], undefined, "and left Handbook's");
  assert.deepEqual(w.store.get("docs/plan/versions/v2").github, { commit: theirs, conn: C }, "the version keeps the connection its commit is in");
  assert.notEqual(w.doc("plan").sync.conn, C);
  // A version made there names that connection.
  w.publish("plan", "site", md("# Plan, on the site\n"));
  w.clock += MIN;
  await site.pass2();
  assert.deepEqual(w.store.get("docs/plan/versions/v3").github, { commit: site.head(), conn: site.C2 });
  namesNoRepository();
});

test("a crash after the branch moved, with nothing changed since, sends nothing more", async () => {
  const w = world();
  fiveDocs(w);
  let lost = false;
  w.tap({
    after: (req) => {
      if (req.method === "PATCH" && !lost) {
        lost = true;
        throw new TypeError("fetch failed", { cause: Object.assign(new Error("other side closed"), { code: "UND_ERR_SOCKET" }) });
      }
    },
  });
  await assert.rejects(w.pass());
  const moved = w.head().sha;
  w.clock += MIN;
  await w.pass();
  assert.equal(w.head().sha, moved, "no second commit");
  assert.equal(w.items().length, 5);
  assert.equal(w.item("plan").commit, moved);
});

/** A first pass that dies once the branch has moved to its commit, before the records are written: the answer never arrives. */
async function diesAfterTheBranchMoves(w) {
  let lost = false;
  w.tap({
    after: (req) => {
      if (req.method === "PATCH" && !lost) {
        lost = true;
        throw new TypeError("fetch failed", { cause: Object.assign(new Error("other side closed"), { code: "UND_ERR_SOCKET" }) });
      }
    },
  });
  await assert.rejects(w.pass());
  setTransport(w.gh.transport);
  assert.equal(w.conn().pending.commit, w.head().sha);
  assert.equal(w.items().length, 0);
}

test("a crash after the branch moved, then a push renaming what that commit added, settles the commit's records, and the rename is followed, never sent again beside it", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  await diesAfterTheBranchMoves(w);
  const landed = w.head().sha;
  w.push({ "docs/plan.md": null, "docs/roadmap.md": "# Plan\n" }, { renames: { "docs/plan.md": "docs/roadmap.md" } });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.conn().pending, undefined);
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "docs/other.md", "docs/roadmap.md"], "one copy, where GitHub put it");
  assert.equal(w.doc("plan").fileName, "roadmap.md", "GitHub's rename came home");
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/roadmap.md"]);
  assert.equal(w.item("other").commit, landed, "the records the crash left out name the commit that carried them");
});

test("a write-ahead record whose commit GitHub can't compare with the head is dropped, logged, and the pass goes on", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await diesAfterTheBranchMoves(w);
  w.push({ "README.md": "# Notes, edited\n" });
  w.tap({ before: (req, path) => (req.method === "GET" && path.includes("/compare/") ? { status: 502, headers: {}, body: "{}" } : undefined) });
  w.clock += MIN;
  const { outcome } = await w.pass();
  assert.equal(outcome, "done");
  assert.equal(w.conn().pending, undefined);
  assert.equal(w.conn().state, "active");
});

test("a write-ahead record whose commit never reached the branch is dropped, and nothing it names is agreed", async () => {
  const w = world({ conn: { pending: { commit: "f".repeat(40), parent: BASE, items: [{ docId: "plan", root: "hb", path: "docs/plan.md", paths: { "docs/plan.md": "1".repeat(40) }, version: "v1" }], removed: [], at } } });
  await w.pass();
  assert.equal(w.conn().pending, undefined);
  assert.equal(w.item("plan"), undefined);
});

// --- Review Focus 2: GitHub changes during the pass ----------------------------------

test("Review Focus 2: a push during the pass makes the branch update no fast-forward; the cycle starts again from the new head, carries the file GitHub changed in a pull request, and sends the rest", async () => {
  const w = world();
  fiveDocs(w);
  await w.pass();
  w.publish("plan", "hb", md("# Plan, second\n"));
  w.publish("welcome", "hb", md("# Welcome back\n"));
  let pushed = false;
  w.tap({
    before: (req, path) => {
      if (req.method === "POST" && path.endsWith("/git/commits") && !pushed) {
        pushed = true;
        w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
      }
    },
  });
  w.clock += MIN;
  await w.pass();
  const files = w.files();
  assert.equal(files["docs/plan.md"], "# Plan, edited on GitHub\n", "never overwritten");
  assert.equal(files["docs/welcome.md"], "# Welcome back\n", "the rest went");
  const [last, theirs] = w.commits();
  assert.equal(theirs.message, "Edit on GitHub");
  assert.deepEqual(last.parents, [theirs.sha], "on top of the push, a fast-forward");
  assert.equal(last.message, "Update docs/welcome.md\n\n- docs/welcome.md: updated by Ana K");
  assert.equal(w.asked("PATCH", "/git/refs/heads/main").length, 3, "the export, the refused one, and the one after the restart");
  assert.deepEqual(stateOf(w, "plan"), ["conflict", "changed-on-github", "docs/plan.md"]);
  assert.equal(w.item("plan").version, "v1", "what was agreed stays");
  assert.equal(w.item("plan").pr.number, 1, "a pull request carries Bikeshed's copy instead (lib/github/pulls.ts)");
  assert.deepEqual(stateOf(w, "welcome"), ["synced", undefined, "docs/welcome.md"]);
  assert.equal(w.item("welcome").version, "v2");
  assert.equal(w.conn().state, "active", "a moved head is never a pause");
});

test("a refusal whose words say the branch is protected, while the head moved, starts again and lands: only the head decides", async () => {
  const w = world();
  fiveDocs(w);
  let refused = false;
  w.tap({
    before: (req) => {
      if (req.method === "PATCH" && !refused) {
        refused = true;
        w.push({ "LICENSE": "MIT\n" });
        return { status: 422, headers: {}, body: JSON.stringify({ message: "Protected branch update failed" }) };
      }
    },
  });
  await w.pass();
  assert.equal(w.conn().state, "active");
  assert.equal(w.conn().reason, undefined);
  assert.deepEqual(w.files(), { ...FIVE, LICENSE: "MIT\n" });
  assert.equal(w.items().length, 5);
});

test("after three heads that moved in one pass, the pass hands over to a continuation, which sends", async () => {
  const w = world();
  fiveDocs(w);
  let refusals = 0;
  w.tap({
    before: (req) => {
      if (req.method === "PATCH" && refusals < 4) {
        refusals += 1;
        w.push({ [`elsewhere/${refusals}.txt`]: "x\n" });
        return { status: 422, headers: {}, body: JSON.stringify({ message: "Update is not a fast forward" }) };
      }
    },
  });
  assert.equal((await w.pass()).outcome, "continued");
  assert.equal(refusals, 4, "the first try and three restarts");
  assert.equal(w.items().length, 0);
  await w.drain();
  assert.equal(w.items().length, 5);
  assert.equal(w.files()["docs/plan.md"], "# Plan\n");
});

// --- Review Focus 4: a credential, and a file GitHub won't take ------------------------

test("Review Focus 4: a document whose AGENTS.md holds a credential, and a 150 MB file, are never sent, and the rest of the commit goes", async () => {
  const w = world();
  // Shaped like a token, made here and now, so nothing token-shaped is ever committed.
  const token = ["gh", "p_", randomBytes(18).toString("hex")].join("");
  w.publish("keys", "hb", { title: "Keys", files: { "index.md": "# Keys\n", "index.html": "<p>Keys</p>", "AGENTS.md": `Deploy with ${token}\n` }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  w.publish("film", "hb", { title: "Film", files: { "index.md": "# Film\n", "index.html": "<p>Film</p>", "video.mp4": "not really a film" }, format: "markdown", entry: "index.html", sourceEntry: "index.md", sizes: { "video.mp4": 150 * 1024 * 1024 } });
  w.publish("plain", "hb", { title: "Plain", ...md("# Plain\n") });
  await w.pass();
  assert.deepEqual(w.files(), { "README.md": README, "docs/film/index.md": "# Film\n", "docs/plain.md": "# Plain\n" });
  const [made] = w.commits();
  assert.equal(made.message, "Update 2 files in docs\n\n- docs/film: added by Ana K\n- docs/plain.md: added by Ana K");
  const tree = w.asked("POST", "/git/trees")[0].json.tree.map((e) => e.path);
  assert.ok(!tree.some((p) => p.startsWith("docs/keys")), "nothing of the document with a credential is in the tree");
  assert.ok(!tree.includes("docs/film/video.mp4"));
  assert.ok(!JSON.stringify(w.gh.requests.map((r) => r.body ?? "")).includes(token), "the credential never left");
  assert.ok(!w.bucket.downloads.some((k) => k === `docs/film/blobs/${sha256("not really a film")}`), "a file too large to send is never read");
  assert.deepEqual(stateOf(w, "keys"), ["refused", "credential", "docs/keys"]);
  assert.deepEqual(stateOf(w, "film"), ["partial", "too-large", "docs/film"]);
  assert.deepEqual(stateOf(w, "plain"), ["synced", undefined, "docs/plain.md"]);
  assert.deepEqual(w.mapping("hb").attention, [
    { docId: "film", state: "partial", reason: "too-large", path: "docs/film", detail: ["docs/film/video.mp4"] },
    { docId: "keys", state: "refused", reason: "credential", path: "docs/keys", detail: ["docs/keys/AGENTS.md"] },
  ], "each attention entry names the file at fault, as its document's status does");
  assert.equal(w.item("keys"), undefined);
  assert.deepEqual(w.item("film").paths, { "docs/film/index.md": gitSha("# Film\n") });
});

// --- Review Focus 5: two mappings in one pass ----------------------------------------

test("Review Focus 5: two mappings of one connection changing in one pass make one commit, each line naming its own person", async () => {
  const w = world({ maps: ["hb", "ben"] });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("ideas", "ben-notes", { title: "Ideas", ...md("# Ideas\n"), by: "ben" });
  await w.pass();
  const commits = w.commits();
  assert.equal(commits.length, 2, "one commit");
  assert.equal(commits[0].message, "Update 2 files in the repository\n\n- ben/ideas.md: added by Ben S\n- docs/plan.md: added by Ana K");
  assert.deepEqual(w.files(), { "README.md": README, "ben/ideas.md": "# Ideas\n", "docs/plan.md": "# Plan\n" });
  assert.equal(w.item("ideas").root, "ben-notes");
  assert.equal(w.item("plan").root, "hb");
});

test("a person with no name chosen is someone in Bikeshed, and nobody's address is ever in a commit", async () => {
  const w = world();
  w.store.delete("profiles/u-ana");
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n"), note: "First cut" });
  await w.pass();
  const [made] = w.commits();
  assert.equal(made.message, "Add docs/plan.md\n\n- docs/plan.md: added by someone in Bikeshed");
  assert.ok(!JSON.stringify(w.gh.requests.map((r) => r.body ?? "")).includes("@example.com"));
});

test("an update of one document whose version has a note is committed under the note", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  w.publish("plan", "hb", { ...md("# Plan\n\nMore.\n"), note: "Add the second paragraph" });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.commits()[0].message, "Add the second paragraph\n\n- docs/plan.md: updated by Ana K");
});

// --- The branch's protection --------------------------------------------------------

test("a branch that refuses the push while its head stays pauses the connection protected, retries at most once in ten minutes, at once on Sync now, and clears when a push lands", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  // Words that would read as a moved head: only the head decides.
  w.gh.state.protected = { 101: { main: "Update is not a fast forward" } };
  w.publish("plan", "hb", md("# Plan, second\n"));
  w.clock += MIN;
  await w.kick();
  const conn = w.conn();
  assert.equal(conn.state, "paused");
  assert.equal(conn.reason, "protected");
  assert.equal(conn.triedAt.toMillis(), w.clock);
  assert.equal(conn.pending, undefined, "the refused commit is forgotten");
  assert.deepEqual(w.store.get("folders/hb").sync, ROOT("hb", "docs", "paused", { reason: "protected", visibility: "private" }), "the root says so");
  assert.equal(w.item("plan").version, "v1", "nothing agreed");
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/plan.md"], "the status waits too");
  const patches = () => w.asked("PATCH", "/git/refs/").length;
  assert.equal(patches(), 2);
  const resume = await w.op({ op: "resume", folderId: "hb" });
  assert.equal(resume.status, 409, "Resume can't clear a pause GitHub's rules made");
  assert.deepEqual(resume.body, { error: "This folder's sync is paused by Bikeshed. Choose Sync now once its cause is put right.", reason: "protected" });

  w.clock += 5 * MIN;
  await w.kick();
  assert.equal(patches(), 2, "no retry within ten minutes");
  w.clock += 6 * MIN;
  await w.kick();
  assert.equal(patches(), 3, "a kick after ten minutes retries");
  assert.equal(w.conn().reason, "protected");
  assert.equal(w.conn().triedAt.toMillis(), w.clock);
  w.clock += MIN;
  await w.kick("op", "101", "syncNow");
  assert.equal(patches(), 4, "Sync now retries at once");

  w.gh.state.protected = {};
  w.clock += MIN;
  await w.kick("op", "101", "syncNow");
  assert.equal(w.conn().state, "active");
  assert.equal(w.conn().reason, undefined);
  assert.equal(w.conn().triedAt, undefined);
  assert.equal(w.files()["docs/plan.md"], "# Plan, second\n");
  assert.equal(w.item("plan").version, "v2");
  assert.equal(w.store.get("folders/hb").sync.state, "connected");
  assert.equal(w.store.get("folders/hb").sync.reason, undefined);
});

// --- The lease and the repository's visibility, before the branch moves -------------

test("the repository turning public during the pass moves no branch, and pauses the mapping whose folder isn't public", async () => {
  const w = world();
  fiveDocs(w);
  w.tap({
    before: (req, path) => {
      if (req.method === "POST" && path.endsWith("/git/commits")) Object.assign(w.gh.state.repos[7][0], { visibility: "public", private: false });
    },
  });
  await w.pass();
  assert.equal(w.asked("PATCH", "/git/refs/").length, 0, "the branch was never asked to move");
  assert.equal(w.head().sha, BASE);
  assert.equal(w.mapping("hb").state, "paused");
  assert.equal(w.mapping("hb").reason, "visibility");
  assert.equal(w.store.get("folders/hb").sync.reason, "visibility");
  assert.equal(w.conn().visibility, "public");
  assert.equal(w.items().length, 0);
  assert.equal(w.conn().pending, undefined);
});

test("a lease lost before the branch moves moves no branch, and the pass stops", async () => {
  const w = world();
  fiveDocs(w);
  let reads = 0;
  w.tap({
    before: (req, path) => {
      // The fourth read of the repository is the live check just before the branch would move: the cycle's, the tree's, the commit's, then the move's.
      if (req.method === "GET" && path === "/repositories/101" && ++reads === 4) {
        w.store.get(CONN).lease = { holder: "someone-else", run: "r", until: Timestamp.fromMillis(w.clock + 10 * MIN) };
      }
    },
  });
  const report = await w.pass();
  assert.equal(report.outcome, "lost");
  assert.equal(reads, 4);
  assert.equal(w.asked("POST", "/git/commits").length, 1, "the commit was made, and the branch never moved to it");
  assert.equal(w.asked("PATCH", "/git/refs/").length, 0);
  assert.equal(w.head().sha, BASE);
  assert.equal(w.items().length, 0);
  assert.equal(w.conn().lease.holder, "someone-else", "the other pass keeps its lease");
});

test("a lease lost before anything is written to GitHub writes nothing there", async () => {
  const w = world();
  fiveDocs(w);
  w.tap({
    before: (req, path) => {
      if (req.method === "GET" && path.includes("/git/trees/")) w.store.get(CONN).lease = { holder: "someone-else", run: "r", until: Timestamp.fromMillis(w.clock + 10 * MIN) };
    },
  });
  assert.equal((await w.pass()).outcome, "lost");
  assert.equal(w.asked("POST", "/git/").length, 0);
});

// --- The commit's words ---------------------------------------------------------------

test("a branch whose subjects are 60% conventional gets docs: in front, one at 50% doesn't, and the reading is kept a day", async () => {
  // The first commit's subject is one of the thirty.
  const sixty = world({ history: [...Array(18).fill("feat: a"), ...Array(11).fill("Update a")] });
  sixty.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await sixty.pass();
  assert.equal(sixty.commits()[0].message.split("\n")[0], "docs: Add docs/plan.md");
  assert.equal(sixty.asked("GET", "/commits?").length, 1);
  assert.deepEqual(sixty.asked("GET", "/commits?")[0].path, "/repositories/101/commits?sha=main&per_page=30");
  assert.equal(sixty.conn().conventional.prefix, true);
  sixty.publish("plan", "hb", md("# Plan, second\n"));
  sixty.clock += 60 * MIN;
  await sixty.pass();
  assert.equal(sixty.commits()[0].message.split("\n")[0], "docs: Update docs/plan.md");
  assert.equal(sixty.asked("GET", "/commits?").length, 1, "kept, not asked again within a day");
  sixty.publish("plan", "hb", md("# Plan, third\n"));
  sixty.clock += 24 * 60 * MIN;
  await sixty.pass();
  assert.equal(sixty.asked("GET", "/commits?").length, 2, "asked again after a day");

  const fifty = world({ history: [...Array(15).fill("feat: a"), ...Array(14).fill("Update a")] });
  fifty.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await fifty.pass();
  assert.equal(fifty.commits()[0].message.split("\n")[0], "Add docs/plan.md");
  assert.equal(fifty.conn().conventional.prefix, false);
});

// --- Inline text and blobs ------------------------------------------------------------

test("text goes inline, a binary file and text over 512 KiB go as blobs, and a blob already on the branch is never uploaded again", async () => {
  const w = world();
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]), randomBytes(64)]);
  const csv = "a,b\n".repeat(150 * 1024); // 600 KiB of text
  w.publish("pics", "hb", { title: "Pics", files: { "index.md": "# Pics\n", "index.html": "<p>Pics</p>", "logo.png": png, "data.csv": csv }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  await w.pass();
  const blobs = w.asked("POST", "/git/blobs");
  assert.equal(blobs.length, 2);
  for (const b of blobs) assert.equal(b.json.encoding, "base64");
  assert.deepEqual(blobs.map((b) => gitSha(Buffer.from(b.json.content, "base64"))).sort(), [gitSha(png), gitSha(csv)].sort());
  const entries = Object.fromEntries(w.asked("POST", "/git/trees")[0].json.tree.map((e) => [e.path, e]));
  assert.deepEqual(entries["docs/pics/index.md"], { path: "docs/pics/index.md", mode: "100644", type: "blob", content: "# Pics\n" });
  assert.deepEqual(entries["docs/pics/logo.png"], { path: "docs/pics/logo.png", mode: "100644", type: "blob", sha: gitSha(png) });
  assert.deepEqual(entries["docs/pics/data.csv"], { path: "docs/pics/data.csv", mode: "100644", type: "blob", sha: gitSha(csv) });
  assert.equal(w.asked("POST", "/git/trees")[0].json.base_tree, TREE0);

  w.publish("copy", "hb", { title: "Copy", files: { "index.md": "# Copy\n", "index.html": "<p>Copy</p>", "logo.png": png }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.asked("POST", "/git/blobs").length, 2, "the logo was already on the branch");
  const again = Object.fromEntries(w.asked("POST", "/git/trees")[1].json.tree.map((e) => [e.path, e]));
  assert.deepEqual(again["docs/copy/logo.png"], { path: "docs/copy/logo.png", mode: "100644", type: "blob", sha: gitSha(png) });
  assert.equal(Buffer.from(w.gh.state.blobs[`101:${gitSha(png)}`], "base64").equals(png), true);
});

test("an update keeps a file's executable bit as GitHub has it", async () => {
  const w = world();
  w.publish("run", "hb", { title: "Run", files: { "index.md": "# Run\n", "index.html": "<p>Run</p>", "go.sh": "echo 1\n" }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  await w.pass();
  // Someone made it executable on GitHub, the same bytes.
  const tree = w.gh.state.trees[`101:${w.head().tree}`].tree;
  tree.find((e) => e.path === "docs/run/go.sh").mode = "100755";
  w.publish("run", "hb", { files: { "index.md": "# Run\n", "index.html": "<p>Run</p>", "go.sh": "echo 2\n" }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  w.clock += MIN;
  await w.pass();
  const entry = w.asked("POST", "/git/trees")[1].json.tree.find((e) => e.path === "docs/run/go.sh");
  assert.equal(entry.mode, "100755");
});

// --- The per-commit cap -------------------------------------------------------------------

test("four hundred changed paths go as two commits, over two loops of one pass", async () => {
  const w = world();
  for (let i = 0; i < 400; i++) w.publish(`n${String(i).padStart(3, "0")}`, "hb", { title: `Note ${i}`, ...md(`# Note ${i}\n`) });
  const report = await w.pass();
  assert.deepEqual(report, { outcome: "done", loops: 2 });
  const commits = w.commits();
  assert.equal(commits.length, 3);
  assert.equal(commits[1].message.split("\n")[0], "Update 300 files in docs");
  assert.equal(commits[0].message.split("\n")[0], "Update 100 files in docs");
  assert.equal(w.asked("POST", "/git/trees")[0].json.tree.length, 300);
  assert.equal(w.asked("POST", "/git/trees")[1].json.tree.length, 100);
  assert.equal(w.items().length, 400);
  assert.equal(Object.keys(w.files()).length, 401);
  assert.equal(w.conn().dirty, undefined);
});

test("a document's files never straddle two commits: a group that doesn't fit waits whole for the next loop", async () => {
  const w = world();
  for (let i = 0; i < 299; i++) w.publish(`a${String(i).padStart(3, "0")}`, "hb", { title: `A ${i}`, ...md(`# A ${i}\n`) });
  w.publish("zdir", "hb", { title: "Zed", files: { "index.md": "# Zed\n", "index.html": "<p>Zed</p>", "one.txt": "1\n", "two.txt": "2\n" }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  assert.deepEqual(await w.pass(), { outcome: "done", loops: 2 });
  const [first, second] = w.asked("POST", "/git/trees").map((r) => r.json.tree.map((e) => e.path));
  assert.equal(first.length, 299);
  assert.ok(!first.some((p) => p.startsWith("docs/zed/")), "nothing of the directory in the first commit");
  assert.deepEqual(second.sort(), ["docs/zed/index.md", "docs/zed/one.txt", "docs/zed/two.txt"]);
  assert.equal(w.items().length, 300);
});

test("a file in a version whose name won't work on every computer stays home, named by its repository path, and the rest goes", async () => {
  const w = world();
  w.publish("odd", "hb", { title: "Odd", files: { "index.md": "# Odd\n", "index.html": "<p>Odd</p>", "ok.txt": "fine\n", "a:b.txt": "colon\n" }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  await w.pass();
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "docs/odd/index.md", "docs/odd/ok.txt"]);
  assert.deepEqual(stateOf(w, "odd"), ["partial", "name", "docs/odd"]);
  assert.deepEqual(w.mapping("hb").attention, [{ docId: "odd", state: "partial", reason: "name", path: "docs/odd", detail: ["docs/odd/a:b.txt"] }]);
});

test("every reason's attention entry carries what its reason names, cut as a document's status is, and a name clash's document id never", () => {
  const { attentionEntry } = require("../lib/lib/github/send.js");
  const entry = (reason, detail, state = "refused") => attentionEntry({ root: "hb", docId: "d", state, reason, path: "docs/d.md" }, { reason, ...(detail ? { detail } : {}) });
  const base = (reason, state = "refused") => ({ docId: "d", state, reason, path: "docs/d.md" });
  const cases = [
    ["changed-on-github", ["docs/d.md"], "held"],
    ["taken-on-github", ["docs/d/old.md"], "held"],
    ["credential", ["docs/d/AGENTS.md"], "refused"],
    ["folder-name", ["docs/Q1: plans"], "refused"],
    ["name", ["docs/d/a:b.txt"], "partial"],
    ["too-large", ["docs/d/film.mp4", "docs/d/film.mov"], "partial"],
    ["paths-too-long", ["docs/very/deep"], "refused"],
  ];
  for (const [reason, detail, state] of cases) assert.deepEqual(entry(reason, detail, state), { ...base(reason, state), detail }, reason);
  assert.deepEqual(entry("name-clash", ["other-doc-id"]), base("name-clash"), "a name clash's detail is another document's id, which is never written");
  assert.deepEqual(entry("something-new", ["docs/x"]), base("something-new"), "a reason the server doesn't know names no file");
  assert.deepEqual(entry("credential", undefined), base("credential"), "nothing named, no detail");
  const long = Array.from({ length: 7 }, (_, i) => `docs/${String(i).repeat(400)}`);
  const cut = entry("too-large", long, "partial").detail;
  assert.equal(cut.length, 5, "at most five entries");
  assert.ok(cut.every((d) => [...d].length === 300), "each at most 300 characters");
  assert.deepEqual(cut, long.slice(0, 5).map((d) => d.slice(0, 300)));
});

test("an attention entry says where GitHub has a held document by the one path that decides its words, so the list keeps its budget (ruling 5a-R57)", () => {
  const { attentionEntry } = require("../lib/lib/github/send.js");
  const entry = (reason, path, there, state = "held") => attentionEntry({ root: "hb", docId: "d", state, reason, path }, { reason, detail: [path], ...(there ? { there } : {}) }).there;
  // GitHub removed it whole: nothing.
  assert.deepEqual(entry("changed-on-github", "docs/plan.md", []), []);
  // Renamed there: GitHub's place, which the words name.
  assert.deepEqual(entry("changed-on-github", "docs/plan.md", ["docs/roadmap.md"]), ["docs/roadmap.md"]);
  assert.deepEqual(entry("changed-on-github", "docs/guide", ["docs/guide-old/a.png", "docs/guide-old/index.md"]), ["docs/guide-old/a.png"], "a path that only starts the same is no place of its own");
  // Still where it was: a path at its own place, even when another of GitHub's sorts first, as a loose page's copy does.
  assert.deepEqual(entry("changed-on-github", "docs/plan.md", ["docs/img/map.png", "docs/plan.md"]), ["docs/plan.md"]);
  assert.deepEqual(entry("changed-on-github", "docs/guide", ["docs/guide/a.png", "docs/guide/index.md"], "conflict"), ["docs/guide/a.png"]);
  assert.deepEqual(entry("moved-on-github", "docs/plan.md", ["docs/x/plan.md"]), ["docs/x/plan.md"]);
  assert.deepEqual(entry("page-gone-on-github", "docs/guide", ["docs/guide/a.png"]), ["docs/guide/a.png"]);
  // A directory GitHub moved, which its status names: the directory, and one file inside it, so the app can tell the directory from
  // a file in it (app/src/github.ts placeOnGitHub). Moved on both sides in one pass, its status names only files there: one file.
  assert.deepEqual(entry("changed-on-github", "docs/Guides/a", ["docs/Manuals/a", "docs/Manuals/a/README.md", "docs/Manuals/a/index.md"]), ["docs/Manuals/a", "docs/Manuals/a/README.md"]);
  assert.deepEqual(entry("changed-on-github", "docs/Guides/a", ["docs/Manuals/a/README.md", "docs/Manuals/a/index.md"]), ["docs/Manuals/a/README.md"]);
  // The path that decides the words is kept whole, however long, as a status keeps it: shortened, it would be no path GitHub has.
  const long = `docs/${"x".repeat(400)}.md`;
  assert.deepEqual(entry("changed-on-github", "docs/plan.md", [long]), [long]);
  // Nothing where the plan says nothing of where GitHub has it.
  assert.equal(entry("changed-on-github", "docs/plan.md", undefined), undefined);
  // A hold of any reason whose record keeps GitHub's place, which the plan names: GitHub's place, as for a reason that says so.
  assert.deepEqual(entry("expired", "docs/plan.md", ["docs/x/plan.md"]), ["docs/x/plan.md"]);
});

test("an attention entry carries its record's shape beside there, so the manage view tells a directory named like a page from a page", () => {
  const { attentionEntry } = require("../lib/lib/github/send.js");
  const a = { root: "hb", docId: "d", state: "held", reason: "changed-on-github", path: "docs/Guides/notes.md" };
  // Moved on both sides in one pass: its status names only a file inside the directory GitHub moved it to (ruling R87).
  const moved = { reason: "changed-on-github", detail: ["docs/Guides/notes.md/index.md"], there: ["docs/Manuals/notes.md/index.md"] };
  assert.deepEqual(attentionEntry(a, moved, "directory"), { docId: "d", state: "held", reason: "changed-on-github", path: "docs/Guides/notes.md", detail: ["docs/Guides/notes.md/index.md"], there: ["docs/Manuals/notes.md/index.md"], shape: "directory" });
  // Only beside there, which is all the words read it with; and none where the record has none.
  assert.equal(Object.hasOwn(attentionEntry(a, { reason: "changed-on-github", detail: ["docs/Guides/notes.md/index.md"] }, "directory"), "shape"), false);
  assert.equal(Object.hasOwn(attentionEntry(a, moved, undefined), "shape"), false);
  // A page that doesn't come in has no document, and no shape.
  assert.equal(Object.hasOwn(attentionEntry({ root: "hb", state: "refused", reason: "taken-in-bikeshed", path: "docs/x.md" }, undefined, "file"), "shape"), false);
});

test("a move alone names whoever renamed the file or moved the document, by the log entry that put it there, and nobody otherwise", async () => {
  const { Timestamp } = require("firebase-admin/firestore");
  const run = async (events, change) => {
    const w = world({ maps: ["hb", "ben"] });
    w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
    await w.pass();
    const at = (ms) => Timestamp.fromMillis(w.clock + ms);
    w.store.set("profiles/u-dana", { name: "Dana K" });
    change(w.doc("plan"), w);
    events.forEach((e, i) => w.store.set(`docs/plan/events/e${i}`, { actor: { uid: "u-dana", channel: "cli" }, ...e, at: at(e.at) }));
    w.clock += MIN;
    await w.pass();
    const { message } = w.commits()[0];
    return message.slice(message.lastIndexOf(": ") + 2);
  };
  const rename = (d) => { d.fileName = "roadmap.md"; };
  const move = (d) => { d.folderId = "ben-notes"; d.sync = { ...d.sync, root: "ben-notes" }; };
  const renamed = { type: "file.renamed", data: { from: "plan.md", to: "roadmap.md" }, at: 1000 };
  assert.equal(await run([renamed], rename), "moved from docs/plan.md by Dana K");
  assert.equal(await run([{ type: "doc.moved", data: { from: "handbook", to: "ben-notes" }, at: 1000 }], move), "moved from docs/plan.md by Dana K");
  // Anything newer that isn't a move says nothing of it.
  assert.equal(await run([renamed, { type: "doc.renamed", data: { to: "Other" }, actor: { uid: "u-ben", channel: "web" }, at: 2000 }], rename), "moved from docs/plan.md by Dana K");
  const nobody = "moved from docs/plan.md by someone in Bikeshed";
  assert.equal(await run([], rename), nobody, "no entry");
  // Renamed, and then a pass took GitHub's edit in, agreeing the record without the rename: the rename is still what moves it.
  assert.equal(await run([{ ...renamed, at: -5000 }], rename), "moved from docs/plan.md by Dana K", "from before what was last agreed, yet not in it");
  assert.equal(await run([{ ...renamed, actor: { uid: "u-dana", channel: "github" } }], rename), nobody, "a rename that followed GitHub");
  // A rename this move isn't: the file keeps its name, and the move is the folder's.
  assert.equal(await run([renamed], move), nobody, "a rename, where only the folder changed");
  assert.equal(await run([{ ...renamed, data: { from: "plan.md", to: "older.md" } }], rename), nobody, "a rename to another name");
  assert.equal(await run([{ ...renamed, actor: null }], rename), nobody, "an entry with no account");
  assert.equal(await run([renamed], (d, w) => { rename(d); w.store.get("profiles/u-dana").name = "dana@example.com"; }), nobody, "a name that could be an address");
});

test("a move that came of a folder renamed or moved in Bikeshed names whoever did that last, by the folder's placedBy, above the document or at it", async () => {
  const { Timestamp } = require("firebase-admin/firestore");
  const run = async (placed, { log = [] } = {}) => {
    const w = world();
    w.publish("plan", "guides", { title: "Plan", ...md("# Plan\n") });
    await w.pass();
    w.store.set("profiles/u-dana", { name: "Dana K" });
    w.store.set("profiles/u-ben", { name: "Ben O" });
    const at = (ms) => Timestamp.fromMillis(w.clock + ms);
    w.store.get("folders/guides").name = "Manuals";
    for (const [id, uid, ms] of placed) w.store.get(`folders/${id}`).placedBy = { uid, at: at(ms) };
    log.forEach((e, i) => w.store.set(`docs/plan/events/e${i}`, { actor: { uid: "u-ben", channel: "web" }, ...e, at: at(e.at) }));
    w.clock += MIN;
    await w.pass();
    const { message } = w.commits()[0];
    return message.slice(message.lastIndexOf(": ") + 2);
  };
  assert.equal(await run([["guides", "u-dana", 1000]]), "moved from docs/Guides/plan.md by Dana K", "its own folder renamed");
  assert.equal(await run([["hb", "u-dana", 1000], ["guides", "u-ben", 2000]]), "moved from docs/Guides/plan.md by Ben O", "the newest of the folders above it");
  assert.equal(await run([["guides", "u-dana", -5000]]), "moved from docs/Guides/plan.md by someone in Bikeshed", "placed before what was last agreed");
  assert.equal(await run([]), "moved from docs/Guides/plan.md by someone in Bikeshed", "no folder says");
  // A rename of the document's own file, older and long agreed, never claims a move its folder made.
  assert.equal(await run([["guides", "u-dana", 1000]], { log: [{ type: "file.renamed", data: { from: "x.md", to: "plan.md" }, at: -9000 }] }), "moved from docs/Guides/plan.md by Dana K");
  // Nor does the document's own move into this folder, long sent: the folder's rename since is what moves it now.
  assert.equal(await run([["guides", "u-dana", 1000]], { log: [{ type: "doc.moved", data: { from: "elsewhere", to: "guides" }, at: -9000 }] }), "moved from docs/Guides/plan.md by Dana K", "a move into the folder, older than the record");
});

test("a document moved between two mappings of one connection is one git move, and its record and status follow it", async () => {
  const w = world({ maps: ["hb", "ben"] });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  const d = w.doc("plan");
  d.folderId = "ben-notes";
  d.sync = { ...d.sync, root: "ben-notes" };
  w.clock += MIN;
  await w.pass();
  assert.equal(w.commits()[0].message, "Move docs/plan.md to ben/plan.md\n\n- ben/plan.md: moved from docs/plan.md by someone in Bikeshed");
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "ben/plan.md"]);
  assert.equal(w.item("plan").root, "ben-notes");
  assert.equal(w.item("plan").path, "ben/plan.md");
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "ben/plan.md"]);
});

// --- Versions stored before stored files ---------------------------------------------------

test("a version stored under its own prefix is hashed by downloading it once, and served from the cache after", async () => {
  const w = world();
  w.publish("old", "hb", { title: "Old", ...html("<p>Old</p>\n"), legacy: true });
  await w.pass();
  assert.equal(w.files()["docs/old.html"], "<p>Old</p>\n");
  assert.deepEqual(w.bucket.downloads, ["docs/old/v1/index.html"], "read once, for its SHA and its bytes");
  assert.deepEqual(w.item("old").gitOf, { "docs/old/v1/index.html": { gitSha: gitSha("<p>Old</p>\n"), text: true } }, "its SHA, and that it is text");
  w.bucket.downloads.length = 0;
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(w.bucket.downloads, [], "served from the cache");
});

// --- Leaving a tree, and disconnecting --------------------------------------------------

test("a document moved out of the tree is removed from GitHub in a commit, and the document itself is not touched", async () => {
  const w = world();
  fiveDocs(w);
  await w.pass();
  const d = w.doc("plan");
  delete d.sync;
  d.folderId = "plain";
  const before = JSON.stringify(w.doc("plan"));
  w.clock += MIN;
  await w.pass();
  assert.equal(w.commits()[0].message, "Remove docs/plan.md\n\n- docs/plan.md: removed by someone in Bikeshed");
  assert.equal(w.files()["docs/plan.md"], undefined);
  assert.equal(w.item("plan"), undefined);
  assert.equal(JSON.stringify(w.doc("plan")), before, "nothing outside a connected tree is written");
});

test("a document put in the Trash is removed, by the person who trashed it, and its status says nothing is synced", async () => {
  const w = world();
  fiveDocs(w);
  await w.pass();
  w.doc("plan").trashed = { at, by: "u-ana", batch: "b1" };
  w.clock += MIN;
  await w.pass();
  assert.equal(w.commits()[0].message, "Remove docs/plan.md\n\n- docs/plan.md: removed by Ana K");
  const s = w.doc("plan").sync;
  assert.deepEqual(s, { ...IN("hb"), sent: true }, "the marker stays, with no status, and that it was sent");
});

test("disconnecting deletes the mapping's item records and sends nothing; the files stay on GitHub and the names on the documents", async () => {
  const w = world();
  fiveDocs(w);
  await w.pass();
  const head = w.head().sha;
  assert.equal((await w.op({ op: "disconnect", folderId: "hb" })).status, 200);
  await w.drain();
  assert.deepEqual(w.items(), []);
  assert.equal(w.head().sha, head, "no commit");
  assert.deepEqual(w.files(), FIVE);
  assert.equal(w.doc("plan").fileName, "plan.md");
  assert.equal(Object.hasOwn(w.doc("plan"), "sync"), false);
  assert.equal(w.conn(), undefined, "the connection went with its last mapping");
});

// --- What the log says ----------------------------------------------------------------------

test("a plan that could not settle says so in one error line and is sent all the same, and records naming no document here are counted", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  // A document whose version names a file Storage doesn't hold can't be read this pass: its record is left as it is.
  w.publish("lost", "hb", { title: "Lost", ...md("# Lost\n") });
  w.store.set(`${CONN}/items/lost`, { root: "hb", path: "docs/lost.md", paths: { "docs/lost.md": gitSha("# Lost\n") }, version: "v1", commit: BASE, at });
  // GitHub holds what its record agreed: nothing of it changed there, so nothing comes home.
  onFirstTree(w, "docs/lost.md", "# Lost\n");
  w.bucket.objects.delete(`docs/lost/blobs/${sha256("# Lost\n")}`);
  const outbound = require("../lib/lib/github/outbound.js");
  const real = outbound.planOutbound;
  outbound.planOutbound = (...args) => ({ ...real(...args), unsettled: true });
  const logged = { warn: [], error: [] };
  const saved = { warn: console.warn, error: console.error };
  console.warn = (...a) => logged.warn.push(a.join(" "));
  console.error = (...a) => logged.error.push(a.join(" "));
  try {
    await w.pass();
  } finally {
    outbound.planOutbound = real;
    Object.assign(console, saved);
  }
  assert.deepEqual(logged.error, [`[github] outbound unsettled: ${C}`]);
  assert.ok(logged.warn.includes(`[github] outbound: 1 records name no document here, on ${C}`), logged.warn.join("\n"));
  assert.ok(logged.warn.includes("[github] outbound: a version's file is missing from Storage, lost"), logged.warn.join("\n"));
  assert.equal(w.files()["docs/plan.md"], "# Plan\n", "sent all the same");
  assert.equal(w.item("lost").version, "v1", "the record it can't read is left alone");
  assert.equal(w.files()["docs/lost.md"], "# Lost\n", "and nothing of it is deleted or written");
  for (const line of [...logged.warn, ...logged.error]) assert.ok(!/@|# Plan|ghs_/.test(line), line);
});

// --- Checks a pass ran seconds ago ---------------------------------------------------------

test("a kick a pass's own writes or an edit made skips the repository check run under a minute ago; GitHub's own kick and Sync now never do", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  const checks = () => w.gh.requests.filter((r) => r.method === "GET" && r.path === "/repositories/101").length;
  const had = checks();
  w.clock += 30_000;
  await w.kick("doc", "plan", "version.published");
  assert.equal(checks(), had, "a document's kick under a minute later");
  await w.kick("folder", "hb", "folder.write");
  assert.equal(checks(), had, "a folder's kick under a minute later");
  await w.kick("webhook", "101", "push");
  assert.equal(checks(), had + 1, "a push is GitHub's own news");
  await w.kick("op", "101", "syncNow");
  assert.equal(checks(), had + 2, "Sync now");
  w.clock += 61_000;
  await w.kick("doc", "plan", "version.published");
  assert.equal(checks(), had + 3, "over a minute later");
});

// --- Review round 1: what GitHub refuses for good, big writes, a tree too large, and the rest ---------

/** Capture `[github]` log lines while `fn` runs. */
async function logs(fn) {
  const lines = { warn: [], error: [] };
  const saved = { warn: console.warn, error: console.error };
  console.warn = (...a) => lines.warn.push(a.join(" "));
  console.error = (...a) => lines.error.push(a.join(" "));
  try {
    await fn();
  } finally {
    Object.assign(console, saved);
  }
  return lines;
}

/** A document whose image goes as a blob, so each of the three writes is made. */
function picture(w, id = "pics") {
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00]), Buffer.from(id)]);
  w.publish(id, "hb", { title: id, files: { "index.md": `# ${id}\n`, "index.html": "<p>x</p>", "logo.png": png }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
}

for (const route of ["/git/blobs", "/git/trees", "/git/commits"]) {
  test(`GitHub refusing POST ${route} for good pauses the connection write-refused, moves nothing and is never redelivered`, async () => {
    const w = world();
    picture(w);
    // Words that say nothing of what happened: only the status decides.
    w.tap({ before: (req, path) => (req.method === "POST" && path.endsWith(route) ? { status: 403, headers: {}, body: JSON.stringify({ message: "Update is not a fast forward" }) } : undefined) });
    let report;
    const lines = await logs(async () => {
      report = await w.pass();
    });
    assert.deepEqual(report, { outcome: "done", loops: 1 }, "settled, not thrown for the trigger to retry");
    const conn = w.conn();
    assert.equal(conn.state, "paused");
    assert.equal(conn.reason, "write-refused");
    assert.equal(conn.triedAt.toMillis(), w.clock);
    assert.equal(conn.pending, undefined);
    assert.equal(w.asked("PATCH", "/git/refs/").length, 0);
    assert.equal(w.head().sha, BASE);
    assert.equal(w.items().length, 0);
    assert.deepEqual(w.store.get("folders/hb").sync, ROOT("hb", "docs", "paused", { reason: "write-refused", visibility: "private" }));
    assert.ok(lines.warn.includes(`[github] outbound refused: ${C} write-refused`), lines.warn.join("\n"));
  });
}

test("a write-refused connection tries again once in ten minutes, at once on Sync now, says what to do, and clears when a push lands; a 5xx is a retry, never a pause", async () => {
  const w = world();
  // Text alone, so no blob is ever remembered and every 422 is a refusal.
  w.publish("pics", "hb", { title: "pics", ...md("# pics\n") });
  let refusing = true;
  let tries = 0;
  w.tap({
    before: (req, path) => {
      if (req.method !== "POST" || !path.endsWith("/git/trees")) return undefined;
      tries += 1;
      return refusing ? { status: 422, headers: {}, body: "{}" } : undefined;
    },
  });
  await w.pass();
  assert.equal(w.conn().reason, "write-refused");
  const trees = () => tries;
  assert.equal(trees(), 1);
  const resume = await w.op({ op: "resume", folderId: "hb" });
  assert.equal(resume.status, 409);
  assert.deepEqual(resume.body, { error: "This folder's sync is paused by Bikeshed. Choose Sync now once its cause is put right.", reason: "write-refused" });
  w.clock += 5 * MIN;
  await w.kick();
  assert.equal(trees(), 1, "not within ten minutes");
  w.clock += 6 * MIN;
  await w.kick();
  assert.equal(trees(), 2, "after ten minutes");
  assert.equal(w.conn().triedAt.toMillis(), w.clock);
  w.clock += MIN;
  await w.kick("op", "101", "syncNow");
  assert.equal(trees(), 3, "Sync now at once");
  refusing = false;
  w.clock += MIN;
  await w.kick("op", "101", "syncNow");
  assert.equal(w.conn().state, "active");
  assert.equal(w.conn().reason, undefined);
  assert.equal(w.conn().triedAt, undefined);
  assert.equal(w.files()["docs/pics.md"], "# pics\n");
  assert.equal(w.store.get("folders/hb").sync.reason, undefined);

  const busy = world();
  picture(busy);
  busy.tap({ before: (req, path) => (req.method === "POST" && path.endsWith("/git/trees") ? { status: 502, headers: {}, body: "{}" } : undefined) });
  await assert.rejects(busy.pass(), (e) => e.name === "GithubError" && !e.permanent);
  assert.equal(busy.conn().state, "active", "GitHub busy is not a refusal");
});

test("a write has 10 s and a second more per megabyte it sends, up to 240 s", async () => {
  const { writeTimeoutMs } = require("../lib/lib/github/send.js");
  assert.equal(writeTimeoutMs(0), 10_000);
  assert.equal(writeTimeoutMs(1), 11_000);
  assert.equal(writeTimeoutMs(1_000_000), 11_000);
  assert.equal(writeTimeoutMs(1_000_001), 12_000);
  assert.equal(writeTimeoutMs(20 * 1024 * 1024), 31_000);
  assert.equal(writeTimeoutMs(133_000_000), 143_000);
  assert.equal(writeTimeoutMs(10 ** 9), 240_000, "well inside the pass's 480 s");

  const w = world();
  const big = randomBytes(3_000_000);
  w.publish("big", "hb", { title: "Big", files: { "index.md": "# Big\n", "index.html": "<p>Big</p>", "data.bin": big }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  const seen = [];
  w.tap({ before: (req, path) => void seen.push({ method: req.method, path, timeoutMs: req.timeoutMs, size: req.body ? Buffer.byteLength(req.body) : 0 }) });
  await w.pass();
  const blob = seen.find((r) => r.method === "POST" && r.path.endsWith("/git/blobs"));
  assert.equal(blob.timeoutMs, writeTimeoutMs(big.toString("base64").length + 64));
  assert.equal(blob.timeoutMs, 15_000, "4 MB of base64");
  const tree = seen.find((r) => r.method === "POST" && r.path.endsWith("/git/trees"));
  assert.equal(tree.timeoutMs, writeTimeoutMs(tree.size));
  assert.equal(seen.find((r) => r.method === "PATCH").timeoutMs, 11_000);
  assert.ok(seen.filter((r) => r.method === "GET").every((r) => r.timeoutMs === undefined), "a read keeps the client's 10 s");
});

test("a mapping's part of the branch GitHub truncates pauses the connection tree-too-large, retried hourly or on Sync now, and cleared once a read is whole", async () => {
  const w = world();
  fiveDocs(w);
  // The mapping's folder is on the branch, and GitHub cuts its listing short.
  onFirstTree(w, "docs/LICENSE", "MIT\n");
  w.gh.state.trees[`101:${TREE0}`].truncated = true;
  const lines = await logs(() => w.pass());
  assert.equal(w.conn().state, "paused");
  assert.equal(w.conn().reason, "tree-too-large");
  assert.ok(lines.warn.includes(`[github] outbound paused: ${C} tree-too-large`), lines.warn.join("\n"));
  assert.equal(w.asked("POST", "/git/").length, 0, "nothing sent from a tree seen in part");
  assert.deepEqual(w.store.get("folders/hb").sync, ROOT("hb", "docs", "paused", { reason: "tree-too-large", visibility: "private" }));
  const resume = await w.op({ op: "resume", folderId: "hb" });
  assert.deepEqual(resume.body, { error: "This folder's sync is paused by Bikeshed. Choose Sync now once its cause is put right.", reason: "tree-too-large" });
  // Each try reads the mapping's part whole twice: ingest, for what GitHub has that may be new, then the send, which pauses for
  // what it finds, as it always has for a folder whose records name files.
  const reads = () => w.asked("GET", "/git/trees/").filter((r) => r.path.endsWith("?recursive=1")).length;
  assert.equal(reads(), 2);
  w.clock += 30 * MIN;
  await w.kick();
  assert.equal(reads(), 2, "not within the hour");
  w.clock += 31 * MIN;
  await w.kick();
  assert.equal(reads(), 4, "after an hour");
  w.clock += MIN;
  await w.kick("op", "101", "syncNow");
  assert.equal(reads(), 6, "Sync now at once");
  assert.equal(w.conn().reason, "tree-too-large");
  delete w.gh.state.trees[`101:${TREE0}`].truncated;
  // The read is whole, so the pause is over whatever else the cycle meets: here the repository turns public before the branch moves.
  w.tap({ before: (req, path) => { if (req.method === "POST" && path.endsWith("/git/commits")) Object.assign(w.gh.state.repos[7][0], { visibility: "public", private: false }); } });
  w.clock += MIN;
  await w.kick("op", "101", "syncNow");
  assert.equal(w.conn().state, "active");
  assert.equal(w.conn().reason, undefined);
  assert.equal(w.conn().triedAt, undefined);
  assert.equal(w.mapping("hb").reason, "visibility", "only the folder that isn't public waits");
  assert.equal(w.head().sha, BASE);
  setTransport(w.gh.transport);
  Object.assign(w.gh.state.repos[7][0], { visibility: "private", private: true });
  w.clock += MIN;
  await w.kick("op", "101", "syncNow");
  assert.deepEqual(w.files(), { ...FIVE, "docs/LICENSE": "MIT\n" });
});

test("records of a paused mapping still own their paths, and are not logged as naming no document", async () => {
  const w = world({ maps: ["hb", "ben"] });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("ideas", "ben-notes", { title: "Ideas", ...md("# Ideas\n"), by: "ben" });
  await w.pass();
  Object.assign(w.store.get(`${CONN}/mappings/ben-notes`), { state: "paused", reason: "by-owner" });
  w.publish("plan", "hb", md("# Plan 2\n"));
  w.clock += MIN;
  const lines = await logs(() => w.pass());
  assert.deepEqual(lines.warn.filter((l) => l.includes("name no document")), []);
  assert.equal(w.files()["docs/plan.md"], "# Plan 2\n");
  assert.equal(w.files()["ben/ideas.md"], "# Ideas\n", "the paused mapping's file is left as it is");
  assert.equal(w.item("ideas").root, "ben-notes");
});

test("a write-ahead record left while the connection was paused never brings back the records of a mapping removed meanwhile", async () => {
  const w = world({ maps: ["hb", "ben"] });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("ideas", "ben-notes", { title: "Ideas", ...md("# Ideas\n"), by: "ben" });
  let lost = false;
  w.tap({ after: (req) => { if (req.method === "PATCH" && !lost) { lost = true; throw new TypeError("fetch failed", { cause: Object.assign(new Error("closed"), { code: "UND_ERR_SOCKET" }) }); } } });
  await assert.rejects(w.pass());
  const moved = w.head().sha;
  assert.deepEqual(w.conn().pending.items.map((i) => i.root).sort(), ["ben-notes", "hb"]);
  w.gh.state.repos[7][0].archived = true;
  Object.assign(w.store.get(`${CONN}/mappings/ben-notes`), { state: "removing" });
  w.clock += MIN;
  await w.kick("webhook", "101", "repository");
  assert.equal(w.conn().reason, "archived");
  assert.equal(w.mapping("ben-notes"), undefined, "removed while the connection was paused");
  assert.ok(w.conn().pending, "the record waits while GitHub can't be asked");
  w.gh.state.repos[7][0].archived = false;
  w.clock += MIN;
  await w.kick("webhook", "101", "repository");
  assert.equal(w.conn().pending, undefined);
  assert.equal(w.item("ideas"), undefined, "its removal forgot it, and nothing brings it back");
  assert.equal(w.item("plan").commit, moved);
});

test("an AGENTS.md is read for a credential unless it was agreed at that very path, whatever other file shares its bytes", async () => {
  const w = world();
  const token = ["gh", "p_", randomBytes(18).toString("hex")].join("");
  const words = `Deploy with ${token}\n`;
  w.publish("keys", "hb", { title: "Keys", files: { "index.md": "# Keys\n", "index.html": "<p>Keys</p>", "notes.txt": words }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  await w.pass();
  assert.equal(w.files()["docs/keys/notes.txt"], words, "only an AGENTS.md is held to the rule");
  w.publish("keys", "hb", { files: { "index.md": "# Keys\n", "index.html": "<p>Keys</p>", "notes.txt": words, "AGENTS.md": words }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/keys/AGENTS.md"], undefined);
  assert.deepEqual(stateOf(w, "keys"), ["refused", "credential", "docs/keys"]);
});

test("a tree whose listing can't be finished is skipped with a line in the log, and nothing is sent", async () => {
  const w = world();
  fiveDocs(w);
  delete w.store.get("folders/hb").sync.isRoot;
  const lines = await logs(() => w.pass());
  assert.ok(lines.warn.includes(`[github] outbound skipped: ${C} listing`), lines.warn.join("\n"));
  assert.equal(w.gh.requests.filter((r) => r.method !== "GET" && !r.path.startsWith("/app/")).length, 0);
});

test("a document with a file too large and a file whose name a clone can't hold names both, under too-large", async () => {
  const w = world();
  w.publish("film", "hb", { title: "Film", files: { "index.md": "# Film\n", "index.html": "<p>Film</p>", "video.mp4": "big", "a:b.txt": "colon\n" }, format: "markdown", entry: "index.html", sourceEntry: "index.md", sizes: { "video.mp4": 150 * 1024 * 1024 } });
  const outbound = require("../lib/lib/github/outbound.js");
  const real = outbound.planOutbound;
  const inputs = [];
  outbound.planOutbound = (input, ...rest) => (inputs.push(input), real(input, ...rest));
  try {
    await w.pass();
  } finally {
    outbound.planOutbound = real;
  }
  assert.deepEqual(inputs[0].items.find((i) => i.docId === "film").partial, { reason: "too-large", files: ["docs/film/a:b.txt", "docs/film/video.mp4"] });
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "docs/film/index.md"]);
  assert.deepEqual(stateOf(w, "film"), ["partial", "too-large", "docs/film"]);
});

test("a list of subjects GitHub refuses reads as not conventional and is kept a day; the reading is written only under the lease", async () => {
  const w = world({ history: Array(29).fill("feat: a") });
  w.gh.state.fail["/repositories/101/commits"] = 403;
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  assert.equal(w.commits()[0].message.split("\n")[0], "Add docs/plan.md");
  assert.equal(w.conn().conventional.prefix, false);
  w.publish("plan", "hb", md("# Plan 2\n"));
  w.clock += MIN;
  await w.pass();
  assert.equal(w.asked("GET", "/commits?").length, 1, "not asked again within a day");

  const lease = world({ history: Array(29).fill("feat: a") });
  lease.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  lease.tap({ before: (req, path) => { if (path.endsWith("/commits") && req.method === "GET") lease.store.get(CONN).lease = { holder: "someone-else", run: "r", until: Timestamp.fromMillis(lease.clock + 10 * MIN) }; } });
  assert.equal((await lease.pass()).outcome, "lost");
  assert.equal(lease.conn().conventional, undefined);
  assert.equal(lease.asked("POST", "/git/commits").length, 0);
});

test("a lease lost while settling a write-ahead record stops the cycle there", async () => {
  const w = world();
  fiveDocs(w);
  let lost = false;
  w.tap({ after: (req) => { if (req.method === "PATCH" && !lost) { lost = true; throw new TypeError("fetch failed", { cause: Object.assign(new Error("closed"), { code: "UND_ERR_SOCKET" }) }); } } });
  await assert.rejects(w.pass());
  w.tap({ before: (req, path) => { if (path.endsWith("/branches/main")) w.store.get(CONN).lease = { holder: "someone-else", run: "r", until: Timestamp.fromMillis(w.clock + 10 * MIN) }; } });
  w.gh.requests.length = 0;
  w.clock += MIN;
  assert.equal((await w.pass()).outcome, "lost");
  assert.deepEqual(w.gh.requests.filter((r) => r.path.includes("/git/")).map((r) => r.path), [], "no tree read, nothing sent");
  assert.equal(w.items().length, 0, "the holder settles it");
  assert.ok(w.conn().pending);
});

test("a branch with a slash in its name is read and moved by paths that keep the slash", async () => {
  const w = world({ branch: "feature/x" });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  assert.deepEqual(w.asked("GET", "/branches/").map((r) => r.path), ["/repositories/101/branches/feature/x"]);
  assert.deepEqual(w.asked("PATCH", "/git/refs/").map((r) => r.path), ["/repositories/101/git/refs/heads/feature/x"]);
  assert.equal(w.files()["docs/plan.md"], "# Plan\n");
});

test("bytes go exactly as stored: CRLF and no final newline inline, a BOM and text over 512 KiB as blobs, exactly 512 KiB inline", async () => {
  const w = world();
  const crlf = "# Title\r\n\r\nLine one\r\nLine two\r\n";
  const noNewline = "no final newline";
  const bom = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from("with a bom\n")]);
  const exact = Buffer.alloc(512 * 1024, 0x61);
  exact[exact.length - 1] = 0x0a;
  const over = Buffer.alloc(512 * 1024 + 1, 0x62);
  const files = { "index.md": crlf, "index.html": "<p>x</p>", "nonl.txt": noNewline, "bom.txt": bom, "exact.txt": exact, "over.txt": over };
  w.publish("bytes", "hb", { title: "Bytes", files, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  await w.pass();
  const sent = Object.fromEntries(w.asked("POST", "/git/trees")[0].json.tree.map((e) => [e.path.split("/").pop(), e]));
  assert.equal(sent["index.md"].content, crlf);
  assert.equal(sent["nonl.txt"].content, noNewline);
  assert.equal(Buffer.byteLength(sent["exact.txt"].content), 512 * 1024);
  assert.equal(sent["bom.txt"].sha, gitSha(bom));
  assert.equal(sent["over.txt"].sha, gitSha(over));
  const stored = Object.fromEntries(w.gh.state.trees[`101:${w.head().tree}`].tree.map((e) => [e.path.split("/").pop(), Buffer.from(w.gh.state.blobs[`101:${e.sha}`], "base64")]));
  for (const [name, bytes] of Object.entries(files)) if (name !== "index.html") assert.ok(Buffer.from(bytes).equals(stored[name]), name);
  const before = w.asked("POST", "/git/").length;
  w.clock += MIN;
  await w.pass();
  assert.equal(w.asked("POST", "/git/").length, before, "the same bytes agree, so nothing goes again");
  assert.deepEqual(stateOf(w, "bytes"), ["synced", undefined, "docs/bytes"]);
});

test("a crash between two chunks of records leaves the write-ahead record, and the next cycle writes them all", async () => {
  const w = world();
  for (let i = 0; i < 250; i++) w.publish(`n${String(i).padStart(3, "0")}`, "hb", { title: `Note ${i}`, ...md(`# Note ${i}\n`) });
  const real = w.db.runTransaction.bind(w.db);
  let chunks = 0;
  w.db.runTransaction = (fn, opts) => real(async (tx) => {
    const set = tx.set;
    let records = false;
    tx.set = (ref, ...rest) => { if (ref.path.includes("/items/")) records = true; return set(ref, ...rest); };
    const out = await fn(tx);
    if (records && ++chunks === 2) throw new Error("the instance stopped");
    return out;
  }, opts);
  await assert.rejects(w.pass(), /the instance stopped/);
  const moved = w.head().sha;
  assert.equal(w.items().length, 200, "the first chunk landed");
  assert.equal(w.conn().pending.commit, moved, "the record that finishes the job is still there");
  w.clock += MIN;
  await w.pass();
  assert.equal(w.head().sha, moved, "no second commit");
  assert.equal(w.items().length, 250);
  assert.ok(w.items().every((path) => w.store.get(path).commit === moved));
  assert.equal(w.conn().pending, undefined);
});

// --- Review round 2: a commit inside one pass, and a send pause with nothing behind it ---------------------

const MiB = 1024 * 1024;
const b64length = (n) => Math.ceil(n / 3) * 4;
const { MAX_FILE_BYTES } = require("../lib/lib/github/laidout.js");
const { writeTimeoutMs } = require("../lib/lib/github/send.js");
/**
 * A film as large as these tests make one: a mebibyte under the most Bikeshed sends (lib/github/laidout.ts `MAX_FILE_BYTES`), so it
 * goes. Every count of films below is worked out from it and the budget its test meets, never written down, so the tests follow
 * that most when it changes.
 */
const FILM = MAX_FILE_BYTES - MiB;
/** The longest a film's upload is allowed: `writeTimeoutMs` of its base64, 10 s and a second for each megabyte begun. */
const FILM_ALLOWED_MS = writeTimeoutMs(b64length(FILM) + 64);
/** The most films a commit's 200 MiB of blobs holds: one more is past it. */
const COMMIT_FILMS = Math.floor((200 * MiB) / FILM);

/** A document of `n` binary files, each claimed by its record to weigh `size` bytes (`size + i`, so the largest is the last). */
function bins(w, id, n, size) {
  const files = { "index.md": `# ${id}\n`, "index.html": "<p>x</p>" };
  const sizes = {};
  for (let i = 0; i < n; i++) {
    files[`f${i}.bin`] = Buffer.concat([Buffer.from([0, 1, 2]), Buffer.from(`${id}-${i}`)]);
    if (size !== undefined) sizes[`f${i}.bin`] = size + i;
  }
  w.publish(id, "hb", { title: id, files, format: "markdown", entry: "index.html", sourceEntry: "index.md", sizes });
}

test("slow blobs never start after the pass's deadline nor run past 520 s from its start: the pass hands over, and its continuation sends", async () => {
  const w = world();
  bins(w, "media", 5);
  const T = w.clock;
  const writes = [];
  w.tap({ before: (req, path) => { if (req.method === "POST" && path.endsWith("/git/blobs")) { writes.push({ at: w.clock - T, timeoutMs: req.timeoutMs }); w.clock += 150_000; } } });
  assert.equal((await w.pass()).outcome, "continued");
  assert.equal(writes.length, 4, "the fifth would start at 600 s");
  for (const x of writes) {
    assert.ok(x.at < 480_000, `a blob started at ${x.at} ms`);
    assert.ok(x.at + x.timeoutMs <= 520_000, `a blob could run to ${x.at + x.timeoutMs} ms`);
  }
  assert.equal(w.asked("POST", "/git/trees").length, 0);
  assert.equal(w.asked("PATCH", "/git/refs/").length, 0);
  assert.equal(w.conn().pending, undefined, "no write-ahead record for a commit never made");
  setTransport(w.gh.transport);
  await w.drain();
  assert.equal(Object.keys(w.files()).filter((p) => p.startsWith("docs/media/")).length, 6);
});

test("a pass whose reading took up to its deadline starts no blob after it", async () => {
  const w = world();
  bins(w, "media", 2);
  const T = w.clock;
  const blobs = [];
  // Reading what Bikeshed holds runs to 479 s: the send keeps the SHAs it worked out as soon as it has read them all.
  const set = w.store.set;
  w.store.set = function (key, value) {
    if (key.startsWith(`${CONN}/hashes/`) && w.clock === T) w.clock = T + 479_000;
    return set.call(w.store, key, value);
  };
  w.tap({
    before: (req, path) => {
      if (req.method === "POST" && path.endsWith("/git/blobs")) { blobs.push(w.clock - T); w.clock += 30_000; }
    },
  });
  assert.equal((await w.pass()).outcome, "continued");
  assert.deepEqual(blobs, [479_000], "the second, at 509 s, never starts");
  assert.equal(w.asked("PATCH", "/git/refs/").length, 0);
});

test("a document of more files than a commit's 200 MiB of blobs holds goes up in one fresh pass, as one commit", async () => {
  const w = world();
  // One film past a commit's 200 MiB of blobs: a lone group goes all the same.
  const n = COMMIT_FILMS + 1;
  bins(w, "film", n, FILM);
  const T = w.clock;
  // Each as long as the slowest upload it is allowed: the last starts well inside the 480 s deadline, and all are up with time left
  // before the 520 s hard stop for the tree, the commit and the branch's move, each a second's wait and an 11 s write.
  w.tap({ before: (req, path) => { if (req.method === "POST" && path.endsWith("/git/blobs")) w.clock += FILM_ALLOWED_MS; } });
  assert.deepEqual(await w.pass(), { outcome: "done", loops: 1 });
  assert.equal(w.commits().length, 2, "one commit");
  assert.equal(w.asked("POST", "/git/blobs").length, n);
  assert.ok(w.clock - T < 520_000);
  assert.deepEqual(stateOf(w, "film"), ["synced", undefined, "docs/film"]);
});

test("a commit carries at most 200 MiB of blobs, the smaller document first: the larger waits for the next loop", async () => {
  const w = world();
  // As many films as a commit's blobs hold, which fit alone, and one more: past it together.
  bins(w, "a-film", COMMIT_FILMS, FILM);
  bins(w, "b-film", 1, FILM);
  w.tap({ before: (req, path) => { if (req.method === "POST" && path.endsWith("/git/blobs")) w.clock += FILM_ALLOWED_MS; } });
  assert.deepEqual(await w.pass(), { outcome: "done", loops: 2 });
  const [second, first] = w.commits();
  assert.equal(w.commits().length, 3);
  assert.deepEqual(Object.keys(w.files(first.tree)).filter((p) => p.startsWith("docs/")).sort(), ["docs/b-film/f0.bin", "docs/b-film/index.md"]);
  assert.ok(Object.keys(w.files(second.tree)).includes(`docs/a-film/f${COMMIT_FILMS - 1}.bin`));
});

test("a loop takes documents smallest first, so a page goes in the first commit ahead of a larger one before it by name", async () => {
  const w = world();
  // 300 paths, the most a commit carries: taken first, by its name, it would leave the note for the next loop.
  const files = { "index.md": "# Album\n", "index.html": "<p>Album</p>" };
  for (let i = 0; i < 299; i++) files[`p${String(i).padStart(3, "0")}.txt`] = `picture ${i}\n`;
  w.publish("a-album", "hb", { title: "Album", files, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  w.publish("z-note", "hb", { title: "Z note", ...md("# Z\n") });
  assert.deepEqual(await w.pass(), { outcome: "done", loops: 2 });
  assert.deepEqual(w.asked("POST", "/git/trees")[0].json.tree.map((e) => e.path), ["docs/z-note.md"]);
  assert.equal(w.asked("POST", "/git/trees")[1].json.tree.length, 300);
});

test("while a loop uploads, its folder says how many documents are still to go to GitHub, and none once all have gone", async () => {
  const w = world();
  // As many films as a commit's blobs hold, and one more: past it together, so two loops, the smaller first.
  bins(w, "a-film", COMMIT_FILMS, FILM);
  bins(w, "b-film", 1, FILM);
  const seen = [];
  w.tap({
    before: (req, path) => {
      if (req.method === "POST" && path.endsWith("/git/blobs")) {
        seen.push([w.mapping("hb").sending, w.store.get("folders/hb").sync.sending]);
        w.clock += FILM_ALLOWED_MS;
      }
    },
  });
  assert.deepEqual(await w.pass(), { outcome: "done", loops: 2 });
  // Both while the first loop uploads; the one left while the second does, at each of its films.
  assert.deepEqual(seen, [[2, 2], ...Array.from({ length: COMMIT_FILMS }, () => [1, 1])]);
  assert.equal(w.mapping("hb").sending, undefined, "deleted at none");
  assert.equal(w.store.get("folders/hb").sync.sending, undefined);
});

test("a paused folder doesn't say what is still to go, though its mapping keeps the count", async () => {
  const w = world();
  bins(w, "a-film", 1, FILM);
  w.tap({ before: (req, path) => (req.method === "POST" && path.endsWith("/git/blobs") ? { status: 403, headers: {}, body: JSON.stringify({ message: "no" }) } : undefined) });
  await w.pass();
  assert.equal(w.conn().state, "paused");
  assert.equal(w.mapping("hb").sending, 1);
  assert.equal(w.store.get("folders/hb").sync.sending, undefined);
  // The window's line has it, and the screen decides, as it does for what is still to come in.
  assert.equal((await w.op({ op: "status", folderId: "hb" })).body.mappings[0].sending, 1);
});

test("with too little time left before the hard stop for the commit, the pass hands over before making it, and writes no write-ahead record", async () => {
  const w = world();
  fiveDocs(w);
  const T = w.clock;
  w.tap({ after: (req, path) => { if (req.method === "POST" && path.endsWith("/git/trees")) w.clock = T + 515_000; } });
  assert.equal((await w.pass()).outcome, "continued");
  assert.equal(w.asked("POST", "/git/commits").length, 0);
  assert.equal(w.conn().pending, undefined);
  assert.equal(w.head().sha, BASE);
});

test("with too little time left before the hard stop for the branch to move, it stays, and the continuation sends", async () => {
  const w = world();
  fiveDocs(w);
  const T = w.clock;
  let reads = 0;
  // The repository is read at the cycle's start, before the tree, before the commit is made, and before the branch moves: the fourth.
  w.tap({ before: (req, path) => { if (req.method === "GET" && path === "/repositories/101" && ++reads === 4) w.clock = T + 512_000; } });
  assert.equal((await w.pass()).outcome, "continued");
  assert.equal(w.asked("PATCH", "/git/refs/").length, 0);
  assert.equal(w.head().sha, BASE);
  assert.equal(typeof w.conn().pending?.commit, "string", "written, and dropped by the next cycle");
  setTransport(w.gh.transport);
  await w.drain();
  assert.deepEqual(w.files(), FIVE);
  assert.equal(w.commits().length, 2);
  assert.equal(w.conn().pending, undefined);
});

test("a write-refused retry that finds the folder no longer sendable clears the pause, so the root shows the folder's own reason", async () => {
  const w = world();
  picture(w);
  let refusing = true;
  w.tap({ before: (req, path) => (refusing && req.method === "POST" && path.endsWith("/git/trees") ? { status: 403, headers: {}, body: "{}" } : undefined) });
  await w.pass();
  assert.equal(w.conn().reason, "write-refused");
  // The App's access is back, and meanwhile the repository turned public while Handbook isn't.
  refusing = false;
  Object.assign(w.gh.state.repos[7][0], { visibility: "public", private: false });
  w.clock += MIN;
  await w.kick("op", "101", "syncNow");
  assert.equal(w.conn().state, "active");
  assert.equal(w.conn().reason, undefined);
  assert.equal(w.conn().triedAt, undefined);
  assert.equal(w.mapping("hb").reason, "visibility");
  assert.equal(w.store.get("folders/hb").sync.reason, "visibility", "the real cause shows");
});

test("a tree-too-large retry with nothing left to send clears the pause", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  onFirstTree(w, "docs/LICENSE", "MIT\n");
  w.gh.state.trees[`101:${TREE0}`].truncated = true;
  await w.pass();
  assert.equal(w.conn().reason, "tree-too-large");
  w.doc("plan").trashed = { at, by: "u-ana", batch: "b1" };
  w.clock += 2 * 60 * MIN;
  await w.kick("op", "101", "syncNow");
  assert.equal(w.conn().state, "active");
  assert.equal(w.conn().reason, undefined);
  assert.equal(w.store.get("folders/hb").sync.state, "connected");
});

test("a send pause whose only mapping its owner paused clears on the retry, and the root shows the owner's pause", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  w.publish("plan", "hb", md("# Plan 2\n"));
  w.gh.state.trees[`101:${w.head().tree}`].truncated = true;
  w.clock += MIN;
  await w.pass();
  assert.equal(w.conn().reason, "tree-too-large");
  Object.assign(w.mapping("hb"), { state: "paused", reason: "by-owner" });
  w.clock += 2 * 60 * MIN;
  await w.kick("op", "101", "syncNow");
  assert.equal(w.conn().state, "active");
  assert.equal(w.conn().reason, undefined);
  assert.equal(w.store.get("folders/hb").sync.reason, "by-owner");
});

test("a write-refused pause drops the cached installation token, so the retry after the App's access is back asks for a new one", async () => {
  const w = world();
  picture(w);
  let refusing = true;
  w.tap({ before: (req, path) => (refusing && req.method === "POST" && path.endsWith("/git/blobs") ? { status: 403, headers: {}, body: "{}" } : undefined) });
  await w.pass();
  const tokens = () => w.asked("POST", "/app/installations/7/access_tokens").length;
  assert.equal(tokens(), 1);
  refusing = false;
  w.clock += MIN;
  await w.kick("op", "101", "syncNow");
  assert.equal(tokens(), 2, "a fresh token, not the cached one");
  assert.equal(w.conn().state, "active");
  assert.equal(w.files()["docs/pics/index.md"], "# pics\n");
});

// --- Review round 3: every pass moves a commit forward, and the next keeps what it did ---------------------

const KiB = 1024;

/** A publish of `id` whose files are claimed by its record to weigh what `entries` says: bytes tiny, binary and tagged, so an upload names its file. */
function claimed(id, entries, { title = id } = {}) {
  const files = { "index.md": `# ${id}\n`, "index.html": "<p>x</p>" };
  const sizes = {};
  for (const [name, size] of entries) {
    files[name] = Buffer.concat([Buffer.from([0, 1, 2]), Buffer.from(`@${id}/${name}@`)]);
    sizes[name] = size;
  }
  return { title, files, sizes, format: "markdown", entry: "index.html", sourceEntry: "index.md" };
}

/**
 * GitHub taking exactly 1 MB/s on each blob, by the size the record claims
 * for the file it carries, `latencyMs` more per blob, and `gatherMs` of
 * reading before each pass's first look at the branch. Counts each file's
 * uploads.
 */
function slowGithub(w, sizeOf, { latencyMs = 0, gatherMs = 0 } = {}) {
  const sim = { fresh: true, uploads: new Map(), passes: 0 };
  w.tap({
    before: (req, path) => {
      if (sim.fresh && req.method === "GET" && path.includes("/branches/")) {
        sim.fresh = false;
        w.clock += gatherMs;
      }
      if (req.method === "POST" && path.endsWith("/git/blobs")) {
        const tag = /@([^@]+)@/.exec(Buffer.from(JSON.parse(req.body).content, "base64").toString("latin1"))?.[1];
        sim.uploads.set(tag, (sim.uploads.get(tag) ?? 0) + 1);
        w.clock += Math.ceil(b64length(sizeOf(tag)) / 1000) + latencyMs;
      }
    },
  });
  return sim;
}

/** Passes, each a fresh invocation carrying on from the last one's continuation, until `done()` or `max` of them. */
async function passesUntil(w, done, max, sim) {
  const ran = (w.ranKicks ??= new Set());
  let kick;
  for (let n = 1; n <= max; n++) {
    if (sim) {
      sim.fresh = true;
      sim.passes = n;
    }
    await w.pass(kick ? { kick } : {});
    if (done()) return n;
    const next = [...w.store.keys()].filter((p) => p.startsWith("githubKicks/") && w.store.get(p).source === "continue" && !ran.has(p));
    for (const k of next) ran.add(k);
    kick = next.length > 0 ? w.store.get(next[next.length - 1]) : undefined;
    if (!kick) w.clock += MIN;
  }
  return Infinity;
}

const blobRecords = (w) => [...w.store.keys()].filter((p) => p.startsWith(`${CONN}/blobs/`));
const hashRecords = (w) => [...w.store.keys()].filter((p) => p.startsWith(`${CONN}/hashes/`));
const uploadedOnce = (sim) => [...sim.uploads.values()].every((n) => n === 1);

test("a thousand 500 KiB pictures and a plan beside them land within three passes, each picture uploaded once", async () => {
  const w = world();
  w.publish("a-gallery", "hb", claimed("a-gallery", Array.from({ length: 1000 }, (_, i) => [`p${String(i).padStart(4, "0")}.png`, 500 * KiB])));
  w.publish("b-plan", "hb", { title: "Plan B", ...md("# Plan B\n") });
  const sim = slowGithub(w, () => 500 * KiB);
  const landed = () => w.files()["docs/plan-b.md"] !== undefined && Object.keys(w.files()).filter((p) => p.startsWith("docs/a-gallery/")).length === 1001;
  const passes = await passesUntil(w, landed, 6, sim);
  assert.ok(passes <= 3, `landed after ${passes} passes`);
  assert.equal(sim.uploads.size, 1000);
  assert.ok(uploadedOnce(sim), "no picture went twice");
  assert.deepEqual(blobRecords(w), [], "nothing remembered once the commit holds it");
  assert.equal(w.commits().length, 3, "the gallery fills a commit's 300 paths, so the plan follows in the next");
});

/** `n` films of `FILM`, f0.bin onwards, as `claimed` takes them. */
const films = (n) => Array.from({ length: n }, (_, i) => [`f${i}.bin`, FILM]);
/**
 * How long a film takes to go up at the 1 MB/s `slowGithub` and `refusingTrees` stand in for, by its base64. A film started before
 * the 480 s deadline is always up by 508 s, the last moment the tree's 1 s wait and 11 s write end by the 520 s hard stop: films
 * outlast a pass only by being more than it starts.
 */
const FILM_MS = Math.ceil(b64length(FILM) / 1000);
/** How many films one after another a pass starts when the first starts `leadMs` into it: each that starts before the 480 s deadline. */
const startedIn = (leadMs) => Math.ceil((480_000 - leadMs) / FILM_MS);
/**
 * Reading before a pass's first film that puts its 480 s deadline halfway through an upload: the last film the pass starts starts
 * half an upload before the deadline, and the next would start half an upload after it, each well clear of it.
 */
const LEAD_MS = (480_000 - Math.round(FILM_MS / 2)) % FILM_MS;
/** The fewest films whose uploads outlast a pass that reads for `LEAD_MS`: it starts and remembers all but the last. */
const OUTLASTING = startedIn(LEAD_MS) + 1;

test("a document of large files whose uploads outlast a pass, with 95 s of reading in each pass, lands within three passes, each file uploaded once", async () => {
  const w = world();
  // The fewest that outlast a pass after 95 s of reading: it starts all but the last, which the next pass sends before the tree.
  const n = startedIn(95_000) + 1;
  w.publish("film", "hb", claimed("film", films(n)));
  const sim = slowGithub(w, () => FILM, { gatherMs: 95_000 });
  const passes = await passesUntil(w, () => stateOf(w, "film")[0] === "synced", 6, sim);
  assert.ok(passes >= 2 && passes <= 3, `landed after ${passes} passes`);
  assert.equal(sim.uploads.size, n);
  assert.ok(uploadedOnce(sim));
  assert.equal(w.commits().length, 2);
});

test("two documents in one clash group, each filling a commit's 200 MiB of blobs alone, land together within three passes, each file uploaded once", async () => {
  const w = world();
  w.publish("a", "hb", claimed("a", [["small.bin", 10]], { title: "Film" }));
  await w.pass();
  // A moves to Guides with new films; a new document B, titled the same, takes its old name in Handbook. Each has as many films as
  // fit a commit alone; together they are past it, and more than a pass starts.
  w.doc("a").folderId = "guides";
  w.publish("a", "guides", claimed("a", films(COMMIT_FILMS), { title: "Film" }));
  w.publish("b", "hb", claimed("b", films(COMMIT_FILMS), { title: "Film" }));
  w.clock += MIN;
  const sim = slowGithub(w, () => FILM, { gatherMs: LEAD_MS });
  const passes = await passesUntil(w, () => stateOf(w, "a")[0] === "synced" && stateOf(w, "b")[0] === "synced", 6, sim);
  assert.ok(passes >= 2 && passes <= 3, `landed after ${passes} passes`);
  assert.equal(sim.uploads.size, 2 * COMMIT_FILMS);
  assert.ok(uploadedOnce(sim));
  assert.equal(w.commits().length, 3, "the first sync, then one commit carrying both");
  assert.equal(w.doc("b").fileName, "film.md");
  assert.ok(w.files()["docs/film/f0.bin"] !== undefined && w.files()["docs/Guides/film/f0.bin"] !== undefined);
});

for (const latencyMs of [0, 200]) {
  test(`590 binary files of 520 KiB at ${latencyMs} ms a request land within three passes, each uploaded once`, async () => {
    const w = world();
    w.publish("a-gallery", "hb", claimed("a-gallery", Array.from({ length: 590 }, (_, i) => [`p${String(i).padStart(4, "0")}.png`, 520 * KiB])));
    const sim = slowGithub(w, () => 520 * KiB, { latencyMs });
    const passes = await passesUntil(w, () => stateOf(w, "a-gallery")[0] === "synced", 6, sim);
    assert.ok(passes <= 3, `landed after ${passes} passes`);
    assert.equal(sim.uploads.size, 590);
    assert.ok(uploadedOnce(sim));
  });
}

test("a tree GitHub refuses with 422 for naming remembered blobs forgets them all, pauses nothing, and sends them again", async () => {
  const w = world();
  w.publish("film", "hb", claimed("film", films(OUTLASTING)));
  const sim = slowGithub(w, () => FILM, { gatherMs: LEAD_MS });
  assert.equal((await w.pass()).outcome, "continued", "the blobs outlast the pass");
  assert.equal(blobRecords(w).length, OUTLASTING - 1, "each it sent remembered");
  // GitHub lost them meanwhile.
  for (const key of Object.keys(w.gh.state.blobs)) if (Buffer.from(w.gh.state.blobs[key], "base64").includes("@film/")) delete w.gh.state.blobs[key];
  setTransport(w.gh.transport);
  sim.uploads.clear();
  const seen = [];
  const notes = [];
  w.tap({
    before: (req, path) => {
      if (req.method === "POST" && path.endsWith("/git/blobs")) seen.push(path);
      if (req.method === "POST" && path.endsWith("/git/trees")) notes.push(w.conn().blobsForgottenAt?.toMillis() ?? null);
    },
  });
  w.clock += MIN;
  const lines = await logs(() => w.drain());
  assert.equal(w.conn().state, "active", "not a refusal");
  assert.deepEqual(notes, [null, w.clock], "when they were forgotten is noted before the tree is sent again");
  assert.equal(w.conn().blobsForgottenAt, undefined, "and cleared by the push that landed");
  assert.equal(seen.length, 1 + OUTLASTING, "the last, which the first pass left, then each once more");
  assert.equal(stateOf(w, "film")[0], "synced");
  assert.equal(w.commits().length, 2);
  assert.deepEqual(blobRecords(w), []);
  assert.ok(lines.warn.includes(`[github] outbound: remembered blobs forgotten, ${C}`), lines.warn.join("\n"));
});

test("a tree refused with 422 when it named no remembered blob is a refusal: the connection pauses write-refused", async () => {
  const w = world();
  picture(w);
  w.tap({
    before: (req, path) => {
      if (req.method !== "POST" || !path.endsWith("/git/trees")) return undefined;
      w.clock += 200_000;
      return { status: 422, headers: {}, body: "{}" };
    },
  });
  assert.deepEqual(await w.pass(), { outcome: "done", loops: 1 });
  assert.equal(w.conn().reason, "write-refused");
});

test("a blob remembered for more than a day is uploaded again", async () => {
  const w = world();
  w.publish("film", "hb", claimed("film", films(OUTLASTING)));
  const sim = slowGithub(w, () => FILM, { gatherMs: LEAD_MS });
  assert.equal((await w.pass()).outcome, "continued");
  assert.equal(blobRecords(w).length, OUTLASTING - 1);
  setTransport(w.gh.transport);
  const seen = [];
  w.tap({ before: (req, path) => { if (req.method === "POST" && path.endsWith("/git/blobs")) seen.push(path); } });
  w.clock += 25 * 60 * MIN;
  await w.drain();
  assert.equal(seen.length, OUTLASTING, "too old to trust, so each sent again, beside the last, which the first pass left");
  assert.equal(stateOf(w, "film")[0], "synced");
  assert.equal(sim.uploads.size, OUTLASTING - 1);
});

test("reading that runs to 300 s keeps every SHA it worked out, hands over, and the next pass reads only the rest", async () => {
  const w = world();
  w.publish("notes", "hb", { title: "Notes", files: Object.fromEntries([["index.md", "# Notes\n"], ["index.html", "<p>n</p>"], ...Array.from({ length: 400 }, (_, i) => [`n${String(i).padStart(3, "0")}.txt`, `note ${i}\n`])]), format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  // Each file takes a second to read.
  let reading = true;
  const download = w.bucket.file;
  const read = [];
  w.bucket.file = (name) => {
    const f = download(name);
    return { ...f, download: async () => { if (reading) { read.push(name); w.clock += 1000; } return f.download(); } };
  };
  // Reading what Bikeshed holds is over once the send has planned and asks which blobs it uploaded already: what the commit reads
  // after is not counted. (The send takes the branch as ingest read it, so its own read of the branch no longer marks this.)
  const getAll = w.db.getAll;
  w.db.getAll = function (...refs) {
    if (refs.some((r) => r.path.startsWith(`${CONN}/blobs/`))) reading = false;
    return getAll.apply(w.db, refs);
  };
  assert.equal((await w.pass()).outcome, "continued");
  const first = read.length;
  assert.ok(first >= 300 && first < 401, `read ${first} files before the stop`);
  assert.equal(hashRecords(w).length, first, "each kept as it was worked out");
  assert.equal(w.asked("POST", "/git/").length, 0);
  read.length = 0;
  reading = true;
  await w.drain();
  assert.equal(read.length, 401 - first, "only what the first pass didn't reach");
  assert.equal(stateOf(w, "notes")[0], "synced");
  assert.equal(Object.keys(w.files()).filter((p) => p.startsWith("docs/notes/")).length, 401);
});

test("a pass that starts past the reading's stop still works out one SHA before it hands over", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("more", "hb", { title: "More", ...md("# More\n") });
  assert.equal((await w.pass({ startedAt: w.clock - 400_000 })).outcome, "continued");
  assert.equal(hashRecords(w).length, 1, "progress the next pass keeps");
});

test("a large blob whose upload could run past the hard stop is never started", async () => {
  const w = world();
  // As large as Bikeshed sends, its upload given `writeTimeoutMs` of its base64, with 5 s less than that left before the 520 s hard
  // stop. No file Bikeshed sends is given as long as the 40 s from the 480 s deadline to the hard stop, so this pass's deadline is the
  // hard stop itself: the hard stop alone keeps the blob from starting.
  const big = Buffer.alloc(MAX_FILE_BYTES, 7);
  big[0] = 0;
  const allowed = writeTimeoutMs(b64length(big.length) + 64);
  w.publish("big", "hb", { title: "Big", files: { "index.md": "# Big\n", "index.html": "<p>Big</p>", "data.bin": big }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  const T = w.clock;
  // The repository is read at the cycle's start, and again live right before the blob, once every SHA is worked out: the second.
  // Moved any earlier, the clock would stop the reading first, at 300 s.
  let reads = 0;
  w.tap({ before: (req, path) => { if (req.method === "GET" && path === "/repositories/101" && ++reads === 2) w.clock = T + 520_000 - allowed + 5_000; } });
  assert.equal((await w.pass({ deadlineMs: 520_000 })).outcome, "continued");
  assert.equal(w.asked("POST", "/git/blobs").length, 0);
});

test("small binary files count as blobs, not as inline text: two documents of 30 binary 500 KiB files go in one commit", async () => {
  const w = world();
  w.publish("a-pics", "hb", claimed("a-pics", Array.from({ length: 30 }, (_, i) => [`p${i}.png`, 500 * KiB])));
  w.publish("b-pics", "hb", claimed("b-pics", Array.from({ length: 30 }, (_, i) => [`p${i}.png`, 500 * KiB])));
  assert.deepEqual(await w.pass(), { outcome: "done", loops: 1 }, "29 MiB of blobs, well inside 200; as inline text, over 20");
  assert.equal(w.commits().length, 2);
  assert.equal(Object.keys(w.files()).filter((p) => p.startsWith("docs/")).length, 62);
});

test("clearing a send pause reads the connection where it changes it, and leaves a pause that is no longer that one", async () => {
  const { clearSendPause } = require("../lib/lib/github/send.js");
  const lease = { holder: "h", run: "r", until: Timestamp.fromMillis(T0 + 10 * MIN) };
  const { db, store } = fakeFirestore({ [CONN]: { state: "paused", reason: "app-removed", lease } });
  const p = { db, connId: C, holder: "h", run: "r", now: () => T0, leaseMs: 10 * MIN };
  let refreshed = 0;
  const seen = { state: "paused", reason: "tree-too-large", triedAt: at };
  assert.equal(await clearSendPause(p, seen, { refreshRoots: async () => void refreshed++ }), "done");
  assert.equal(store.get(CONN).reason, "app-removed", "another pause came meanwhile, and stays");
  assert.equal(refreshed, 0);
  store.get(CONN).reason = "tree-too-large";
  assert.equal(await clearSendPause(p, seen, { refreshRoots: async () => void refreshed++ }), "done");
  assert.equal(store.get(CONN).state, "active");
  assert.equal(store.get(CONN).reason, undefined);
  assert.equal(refreshed, 1);
});

test("a group larger than the blob budget goes alone, in the loop after the smaller ones", async () => {
  const w = world();
  // One film more than the 200 MiB of blobs a commit carries holds, where one fewer would fit beside the plan.
  w.publish("a-film", "hb", claimed("a-film", films(COMMIT_FILMS + 1)));
  w.publish("b-plan", "hb", { title: "Plan B", ...md("# Plan B\n") });
  assert.deepEqual(await w.pass(), { outcome: "done", loops: 2 });
  assert.equal(w.commits().length, 3, "the plan first, then the film alone");
  assert.deepEqual(w.asked("POST", "/git/trees")[0].json.tree.map((e) => e.path), ["docs/plan-b.md"]);
  assert.equal(w.files()["docs/plan-b.md"], "# Plan B\n");
});

// --- Review round 4: a tree refused for good forgets remembered blobs once, not for ever; kept SHAs read only for what changed ---------

/**
 * GitHub refusing every tree with 422 for good, taking 1 MB/s on each blob by the size its record claims, and `gatherMs` of reading
 * before each pass's first look at the branch, as `slowGithub` does. Counts each file's uploads, and the trees.
 */
function refusingTrees(w, size, { gatherMs = 0 } = {}) {
  const sim = { fresh: true, uploads: new Map(), trees: 0 };
  w.tap({
    before: (req, path) => {
      if (sim.fresh && req.method === "GET" && path.includes("/branches/")) {
        sim.fresh = false;
        w.clock += gatherMs;
      }
      if (req.method === "POST" && path.endsWith("/git/blobs")) {
        const tag = /@([^@]+)@/.exec(Buffer.from(JSON.parse(req.body).content, "base64").toString("latin1"))?.[1];
        sim.uploads.set(tag, (sim.uploads.get(tag) ?? 0) + 1);
        w.clock += Math.ceil(b64length(size) / 1000);
        return undefined;
      }
      if (req.method === "POST" && path.endsWith("/git/trees")) {
        sim.trees += 1;
        return { status: 422, headers: {}, body: JSON.stringify({ message: "tree.path contains a malformed path component" }) };
      }
      return undefined;
    },
  });
  return sim;
}

const forgettings = (lines) => lines.warn.filter((l) => l === `[github] outbound: remembered blobs forgotten, ${C}`).length;
const DAY = 24 * 60 * MIN;

test("a tree GitHub keeps refusing with 422 while it names remembered blobs forgets them once, then pauses write-refused within three passes; a day on, blobs sent since are not forgotten again", async () => {
  const w = world();
  w.publish("film", "hb", claimed("film", films(OUTLASTING)));
  const sim = refusingTrees(w, FILM, { gatherMs: LEAD_MS });
  let passes;
  const first = await logs(async () => {
    passes = await passesUntil(w, () => w.conn().state === "paused", 6, sim);
  });
  assert.ok(passes <= 3, `paused after ${passes} passes`);
  assert.equal(w.conn().reason, "write-refused");
  assert.equal(forgettings(first), 1, "forgotten once");
  assert.deepEqual([...sim.uploads.values()], Array(OUTLASTING).fill(2), "each file sent, then sent once more after the forgetting");
  assert.equal(typeof w.conn().blobsForgottenAt?.toMillis, "function", "when they were forgotten is noted");

  // Sync now within the day: refused again at once, with nothing forgotten or sent.
  const trees = sim.trees;
  w.clock += MIN;
  const again = await logs(() => w.kick("op", "101", "syncNow"));
  assert.equal(sim.trees, trees + 1);
  assert.deepEqual([...sim.uploads.values()], Array(OUTLASTING).fill(2), "nothing sent again");
  assert.equal(forgettings(again), 0);
  assert.equal(w.conn().reason, "write-refused");

  // A day on, the remembered blobs have aged out and go up again; GitHub refusing the tree that names them is not another
  // forgetting, since every one was remembered after the last.
  w.clock += DAY + MIN;
  const tried = w.conn().triedAt.toMillis();
  const later = await logs(async () => {
    passes = await passesUntil(w, () => w.conn().triedAt.toMillis() > tried, 6, sim);
  });
  assert.ok(passes <= 2, `refused again after ${passes} passes`);
  assert.equal(forgettings(later), 0, "blobs remembered since the last forgetting are not forgotten");
  assert.deepEqual([...sim.uploads.values()], Array(OUTLASTING).fill(3));
  assert.equal(w.conn().reason, "write-refused");
});

test("a picture whose tree GitHub keeps refusing with 422 is forgotten and sent again on the first Sync now only", async () => {
  const w = world();
  picture(w);
  let trees = 0;
  let blobs = 0;
  w.tap({
    before: (req, path) => {
      if (req.method === "POST" && path.endsWith("/git/blobs")) blobs += 1;
      if (req.method === "POST" && path.endsWith("/git/trees")) {
        trees += 1;
        return { status: 422, headers: {}, body: "{}" };
      }
      return undefined;
    },
  });
  const rows = [];
  const lines = await logs(async () => {
    await w.pass();
    rows.push([trees, blobs, w.conn().reason]);
    for (let i = 0; i < 3; i++) {
      w.clock += MIN;
      await w.kick("op", "101", "syncNow");
      rows.push([trees, blobs, w.conn().reason]);
    }
  });
  // Uploaded fresh, a refusal; remembered, forgotten once and uploaded again, a refusal; then a refusal each time, with nothing sent.
  assert.deepEqual(rows, [[1, 1, "write-refused"], [3, 2, "write-refused"], [4, 2, "write-refused"], [5, 2, "write-refused"]]);
  assert.equal(forgettings(lines), 1);
});

test("a push that lands and ends the pause clears when blobs were last forgotten, so a blob GitHub loses later is sent again once, and lands", async () => {
  const w = world();
  picture(w);
  let refusing = true;
  w.tap({ before: (req, path) => (refusing && req.method === "POST" && path.endsWith("/git/trees") ? { status: 422, headers: {}, body: "{}" } : undefined) });
  await logs(async () => {
    await w.pass();
    w.clock += MIN;
    await w.kick("op", "101", "syncNow");
  });
  assert.equal(w.conn().reason, "write-refused");
  assert.equal(typeof w.conn().blobsForgottenAt?.toMillis, "function");
  refusing = false;
  w.clock += MIN;
  await w.kick("op", "101", "syncNow");
  assert.equal(w.conn().state, "active");
  assert.equal(w.conn().blobsForgottenAt, undefined, "cleared with the pause");
  assert.equal(stateOf(w, "pics")[0], "synced");

  // Minutes later, a film whose blobs outlast a pass, and GitHub loses them before the tree names them.
  w.publish("film", "hb", claimed("film", films(OUTLASTING)));
  slowGithub(w, () => FILM, { gatherMs: LEAD_MS });
  w.clock += MIN;
  assert.equal((await w.pass()).outcome, "continued");
  for (const key of Object.keys(w.gh.state.blobs)) if (Buffer.from(w.gh.state.blobs[key], "base64").includes("@film/")) delete w.gh.state.blobs[key];
  setTransport(w.gh.transport);
  const seen = [];
  w.tap({ before: (req, path) => { if (req.method === "POST" && path.endsWith("/git/blobs")) seen.push(path); } });
  w.clock += MIN;
  const lines = await logs(() => w.drain());
  assert.equal(forgettings(lines), 1);
  assert.equal(seen.length, 1 + OUTLASTING, "the last, which the first pass left, then each once more");
  assert.equal(w.conn().state, "active");
  assert.equal(stateOf(w, "film")[0], "synced");
});

test("a push that lands after a forgetting, with no pause, clears its note, so a blob GitHub loses minutes later is forgotten and sent again once more, with no pause", async () => {
  const w = world();
  /** A film whose blobs outlast a pass, which GitHub loses before the tree names them; then the passes that follow, until none is left. */
  const film = async (id) => {
    w.publish(id, "hb", claimed(id, films(OUTLASTING)));
    slowGithub(w, () => FILM, { gatherMs: LEAD_MS });
    w.clock += MIN;
    assert.equal((await w.pass()).outcome, "continued");
    for (const key of Object.keys(w.gh.state.blobs)) if (Buffer.from(w.gh.state.blobs[key], "base64").includes(`@${id}/`)) delete w.gh.state.blobs[key];
    const seen = { blobs: 0, notes: [], states: new Set() };
    w.tap({
      before: (req, path) => {
        seen.states.add(`${w.conn().state}/${w.conn().reason ?? ""}`);
        if (req.method === "POST" && path.endsWith("/git/blobs")) seen.blobs += 1;
        if (req.method === "POST" && path.endsWith("/git/trees")) seen.notes.push(w.conn().blobsForgottenAt?.toMillis() ?? null);
      },
    });
    w.clock += MIN;
    seen.forgotten = forgettings(await logs(() => w.drain()));
    return seen;
  };
  const one = await film("one");
  assert.equal(one.forgotten, 1);
  assert.deepEqual(one.notes, [null, w.clock], "noted, then the tree sent again");
  assert.equal(w.conn().blobsForgottenAt, undefined, "the push that landed clears it, with no pause to end");
  assert.equal(stateOf(w, "one")[0], "synced");

  const two = await film("two");
  assert.equal(two.forgotten, 1, "forgotten once more");
  assert.equal(two.blobs, 1 + OUTLASTING, "the last, which the first pass left, then each once more");
  assert.deepEqual(two.notes, [null, w.clock]);
  assert.deepEqual([...two.states], ["active/"], "never paused");
  assert.equal(w.conn().state, "active");
  assert.equal(w.conn().blobsForgottenAt, undefined);
  assert.equal(stateOf(w, "two")[0], "synced");
});

test("a tree's 422 forgets remembered blobs only with no forgetting in the last day and some blob it named remembered before the last", () => {
  const { forgetsRemembered } = require("../lib/lib/github/send.js");
  const now = T0;
  const H = 60 * MIN;
  assert.equal(forgetsRemembered(null, [now - H], now), true, "never forgotten before");
  assert.equal(forgetsRemembered(now - H, [now - 2 * H], now), false, "forgotten an hour ago");
  assert.equal(forgetsRemembered(now - DAY + MIN, [now - DAY - H], now), false, "forgotten just under a day ago, whatever the blobs");
  assert.equal(forgetsRemembered(now + H, [now - H], now), false, "a forgetting noted ahead of the clock counts as recent");
  assert.equal(forgetsRemembered(now - DAY - H, [now - 2 * H, now - H], now), false, "every blob remembered since the last forgetting");
  assert.equal(forgetsRemembered(now - DAY - H, [now - 2 * H, now - DAY - 2 * H], now), true, "one remembered before it, over a day ago");
});

test("what the records account for, as a never-sent directory is read beside them, is every place one claims: where it has its files, and where it waits, GitHub's move of it, a pull request's carries and ingest's places, another record's alone (rulings 5a-R15, 5a-R38)", () => {
  const { ownedByRecords } = require("../lib/lib/github/send.js");
  const pr = (extra) => ({ branch: "bikeshed/x", base: "b".repeat(40), kind: "taken", number: 1, paths: { "docs/d/pr.md": "p".repeat(40) }, at: T0, ...extra });
  const records = [
    ["file", { root: "hb", path: "docs/d/f.md", paths: { "docs/d/f.md": "1".repeat(40) }, version: "v1" }],
    ["dir", { root: "hb", path: "docs/d/sub", paths: { "docs/d/sub/index.md": "2".repeat(40), "docs/d/sub/x.png": "3".repeat(40) }, version: "v1" }],
    ["moved", { root: "hb", path: "docs/m.md", paths: { "docs/m.md": "4".repeat(40) }, version: "v1", moved: "docs/d/AGENTS.md" }],
    ["open", { root: "hb", paths: {}, version: null, pr: pr() }],
    ["settled", { root: "hb", paths: {}, version: null, pr: pr({ paths: { "docs/d/gone.md": "5".repeat(40) }, closed: { merged: true, at: T0, bot: false }, closing: true }) }],
  ];
  const of = ownedByRecords(records, [["parked", "docs/d/parked"], ["renamed", "docs/d/r.md"]])("d");
  const kinds = (p) => [of.owned(p), of.claimed(p)];
  assert.deepEqual(kinds("docs/d/f.md"), [true, false], "a file a record names");
  assert.deepEqual(kinds("docs/d/sub/more.md"), [true, false], "beneath a directory record's path");
  assert.deepEqual(kinds("docs/d/AGENTS.md"), [false, true], "where GitHub moved a record, which it keeps");
  assert.deepEqual(kinds("docs/d/pr.md"), [false, true], "what an open pull request carries");
  assert.deepEqual(kinds("docs/d/gone.md"), [false, false], "nothing of one Bikeshed has settled");
  assert.deepEqual(kinds("docs/d/parked/index.md"), [false, true], "beneath a place a mapping remembers");
  assert.deepEqual(kinds("docs/d/r.md"), [false, true], "where ingest found GitHub renamed one this loop");
  assert.deepEqual(kinds("docs/d/index.md"), [false, false], "nobody's");
  assert.deepEqual(kinds("docs/d/f.md.bak"), [false, false], "a claim is a whole path segment");
  // A document's own claims are never in its own way; another's at the same place are.
  const mine = ownedByRecords(records, [["open", "docs/d/x.md"]])("open");
  assert.deepEqual([mine.claimed("docs/d/pr.md"), mine.claimed("docs/d/x.md"), mine.claimed("docs/d/AGENTS.md")], [false, false, true]);
  const shared = ownedByRecords([...records, ["twin", { root: "hb", paths: {}, version: null, pr: pr() }]])("open");
  assert.equal(shared.claimed("docs/d/pr.md"), true, "another record's claim at the same place still counts");
});

test("remembered blobs are forgotten only under the lease, every one or those named", async () => {
  const { forgetBlobs } = require("../lib/lib/github/send.js");
  const lease = { holder: "h", run: "r", until: Timestamp.fromMillis(T0 + 10 * MIN) };
  const shas = ["1", "2", "3"].map((c) => c.repeat(40));
  const { db, store } = fakeFirestore({
    [CONN]: { state: "active", lease: { ...lease, holder: "another" } },
    ...Object.fromEntries(shas.map((s) => [`${CONN}/blobs/${s}`, { at, expireAt: at }])),
  });
  const p = { db, connId: C, holder: "h", run: "r", now: () => T0, leaseMs: 10 * MIN };
  const left = () => [...store.keys()].filter((k) => k.startsWith(`${CONN}/blobs/`)).length;
  await assert.rejects(forgetBlobs(p, [shas[0]]), (e) => e.name === "LeaseLost");
  await assert.rejects(forgetBlobs(p), (e) => e.name === "LeaseLost");
  assert.equal(left(), 3, "nothing forgotten without the lease");
  store.get(CONN).lease = lease;
  await forgetBlobs(p, [shas[0]]);
  assert.equal(left(), 2);
  await forgetBlobs(p);
  assert.equal(left(), 0);
});

test("a lease lost as GitHub refuses the tree leaves the remembered blobs and the note of a forgetting alone, and the pass stops", async () => {
  const w = world();
  w.publish("film", "hb", claimed("film", films(OUTLASTING)));
  slowGithub(w, () => FILM, { gatherMs: LEAD_MS });
  assert.equal((await w.pass()).outcome, "continued");
  assert.equal(blobRecords(w).length, OUTLASTING - 1);
  w.tap({
    before: (req, path) => {
      if (req.method !== "POST" || !path.endsWith("/git/trees")) return undefined;
      w.conn().lease = { ...w.conn().lease, holder: "another", run: "another" };
      return { status: 422, headers: {}, body: "{}" };
    },
  });
  w.clock += MIN;
  assert.equal((await w.pass()).outcome, "lost");
  assert.equal(blobRecords(w).length, OUTLASTING, "nothing forgotten without the lease, and the last, sent this pass, remembered beside them");
  assert.equal(w.conn().blobsForgottenAt, undefined);
});

test("a pass with nothing new over 500 Markdown documents of four files each reads no kept SHA: each comes from its item's record", async () => {
  const { countOps } = require("./opcount.js");
  const w = world();
  for (let i = 0; i < 500; i++) {
    const id = `d${String(i).padStart(3, "0")}`;
    w.publish(id, "hb", { title: `Doc ${i}`, files: { "index.md": `# Doc ${i}\n`, "index.html": `<p>${i}</p>`, "a.txt": `a ${i}\n`, "b.txt": `b ${i}\n` }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  }
  await w.pass();
  assert.equal(Object.keys(w.files()).filter((p) => p.startsWith("docs/")).length, 1500, "each page and its two files; the rendering stays home");
  w.clock += MIN;
  w.bucket.downloads.length = 0;
  const ops = countOps(w.db);
  const report = await w.run(() => reconcile().runPass(ops.db, C, { bucket: w.bucket, now: () => w.clock, sleep: async () => {} }));
  assert.deepEqual(report, { outcome: "done", loops: 1 });
  assert.deepEqual(ops.log().filter((l) => l.startsWith("read") && l.includes("hashes")), []);
  assert.deepEqual(w.bucket.downloads, []);
  assert.equal(w.commits().length, 6, "nothing sent");
});

test("each SHA kept for a file expires a week after it was worked out", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  const kept = hashRecords(w).map((p) => w.store.get(p));
  assert.equal(kept.length, 1);
  assert.deepEqual(kept[0].gitSha, gitSha("# Plan\n"));
  assert.equal(kept[0].text, true);
  assert.equal(kept[0].expireAt.toMillis(), T0 + 7 * DAY);
});

// --- Final review fix wave: where a credential lands, what a commit's records weigh, GitHub's limits, and visibility ---------------

const { storedBytes, recordChunks, RECORD_CHUNK_BYTES } = require("../lib/lib/github/send.js");
const token = () => ["gh", "p_", randomBytes(18).toString("hex")].join("");
const sentAnywhere = (w, secret) => JSON.stringify(w.gh.requests.map((r) => r.body ?? "")).includes(secret);

test("a single-page Markdown document titled Agents lands as agents.md, so it is read for a credential; so is a CLAUDE.md or GEMINI.md, in any case, at any depth", async () => {
  const w = world();
  const [a, b, c] = [token(), token(), token()];
  w.publish("agentsdoc", "hb", { title: "Agents", ...md(`# Agents\n\nDeploy with ${a}\n`) });
  w.publish("claudedoc", "guides", { title: "CLAUDE", ...md(`# Claude\n\nDeploy with ${b}\n`) });
  w.publish("gem", "hb", { title: "Gem", files: { "index.md": "# Gem\n", "index.html": "<p>Gem</p>", "notes/Gemini.md": `Deploy with ${c}\n` }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  w.publish("plainagents", "guides", { title: "Agents", ...md("# Agents\n\nRead the runbook first.\n") });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  assert.deepEqual(w.files(), { "README.md": README, "docs/Guides/agents.md": "# Agents\n\nRead the runbook first.\n", "docs/plan.md": "# Plan\n" });
  for (const secret of [a, b, c]) assert.ok(!sentAnywhere(w, secret), "no credential left");
  assert.deepEqual(stateOf(w, "agentsdoc"), ["refused", "credential", "docs/agents.md"]);
  assert.deepEqual(stateOf(w, "claudedoc"), ["refused", "credential", "docs/Guides/claude.md"]);
  assert.deepEqual(stateOf(w, "gem"), ["refused", "credential", "docs/gem"]);
  assert.deepEqual(stateOf(w, "plainagents"), ["synced", undefined, "docs/Guides/agents.md"], "one with no credential goes");
  assert.equal(w.item("agentsdoc"), undefined);
});

test("a commit carries documents whose records hold at most 4,000 entries and 512 KiB between them, so its write-ahead record stays well inside Firestore's 1 MiB", async () => {
  const w = world();
  const N = 41, F = 100;
  const deck = (i, rev) => {
    const files = { "index.html": `<!doctype html><title>Deck ${i}</title><p>rev ${rev}</p>\n` };
    for (let j = 0; j < F - 1; j++) files[`assets/quarterly-review-slide-image-with-a-long-descriptive-name-number-${String(j).padStart(2, "0")}.svg`] = `<svg xmlns="http://www.w3.org/2000/svg"><!-- ${i}-${j} --></svg>\n`;
    return { files, format: "html", entry: "index.html" };
  };
  for (let i = 0; i < N; i++) w.publish(`deck${String(i).padStart(2, "0")}`, "guides", { title: `Quarterly review deck number ${i}`, ...deck(i, 1) });
  for (let k = 0; k < 30 && (k === 0 || w.conn().dirty); k++) await w.pass();
  assert.equal(Object.keys(w.files()).length, 1 + N * F, "the first export landed");
  const exported = w.commits().length;
  // One changed file in each: 41 paths, well inside 300, but 4,100 record entries, whose paths of about 120 bytes weigh over 512 KiB long before 4,000:
  // each deck's 100 weigh about 100 * (120 + 42), and its main path, so 31 decks go at a time.
  for (let i = 0; i < N; i++) w.publish(`deck${String(i).padStart(2, "0")}`, "guides", { ...deck(i, 2) });
  const pendings = [];
  w.tap({ before: (req) => { if (req.method === "PATCH") pendings.push(structuredClone(w.conn().pending)); } });
  for (let k = 0; k < 5 && (k === 0 || w.conn().dirty); k++) await w.pass();
  assert.equal(w.commits().length, exported + 2, "two commits, 31 decks then 10 (27 then 14 in SHA-256)");
  const entries = pendings.map((p) => p.items.reduce((n, it) => n + Object.keys(it.paths).length, 0));
  // A SHA-256 repository's entries weigh 24 bytes more each, so fewer go in the first.
  assert.deepEqual(entries, GIT === "sha256" ? [2700, 1400] : [3100, 1000]);
  for (const p of pendings) assert.ok(storedBytes(p) < 1024 * 1024, `the write-ahead record weighs ${storedBytes(p)} bytes`);
  assert.equal(Object.values(w.files()).filter((t) => t.includes("rev 2")).length, N);
});

test("records are written in transactions of at most 200 that each weigh at most 4 MiB, in order, a heavier one alone", () => {
  const big = (i, n) => {
    const paths = {};
    const gitOf = {};
    for (let j = 0; j < n; j++) {
      paths[`docs/deck-${i}/assets/slide-image-${String(j).padStart(4, "0")}.svg`] = "a".repeat(40);
      gitOf[createHash("sha256").update(`${i}-${j}`).digest("hex")] = { gitSha: "b".repeat(40), text: true };
    }
    return { root: "hb", path: `docs/deck-${i}`, paths, version: "v1", commit: "c".repeat(40), at: Timestamp.fromMillis(1), gitOf };
  };
  const changes = Array.from({ length: 30 }, (_, i) => [`deck${i}`, big(i, 2000)]);
  const one = storedBytes(changes[0][1]);
  assert.ok(one > 300 * 1024 && one < 1024 * 1024, `a record of 2,000 files weighs ${one} bytes`);
  const chunks = recordChunks(changes);
  assert.ok(chunks.length > 1);
  for (const chunk of chunks) assert.ok(chunk.reduce((n, [, r]) => n + storedBytes(r), 0) <= RECORD_CHUNK_BYTES, "each transaction stays within 4 MiB");
  assert.deepEqual(chunks.flat().map(([id]) => id), changes.map(([id]) => id), "every record, once, in order");
  const small = Array.from({ length: 450 }, (_, i) => [`n${i}`, null]);
  assert.deepEqual(recordChunks(small).map((c) => c.length), [200, 200, 50], "and at most 200 at a time");
  const huge = [["solo", { paths: { x: "y".repeat(5 * 1024 * 1024) } }], ["next", null]];
  assert.deepEqual(recordChunks(huge).map((c) => c.map(([id]) => id)), [["solo"], ["next"]]);
  assert.deepEqual(recordChunks([]), [[]], "a write with nothing to record still changes the connection");
});

test("GitHub's rate limit is kept on the connection as retryAt, at least a minute and at most an hour, and the pass is thrown for the platform to retry", async () => {
  const after = async (status, headers) => {
    const w = world();
    fiveDocs(w);
    w.tap({ before: (req, path) => (req.method === "POST" && path.endsWith("/git/trees") ? { status, headers, body: JSON.stringify({ message: "slow down" }) } : undefined) });
    await assert.rejects(w.pass(), (e) => e.name === "GithubError" && e.permanent === false);
    assert.equal(w.head().sha, BASE);
    assert.equal(w.conn().lease, undefined, "the lease was let go for the retry");
    return (w.conn().retryAt?.toMillis() ?? NaN) - w.clock;
  };
  assert.equal(await after(429, { "retry-after": "120" }), 120_000);
  assert.equal(await after(429, {}), 60_000, "a 429 naming no wait waits a minute");
  assert.equal(await after(403, { "retry-after": "5" }), 60_000, "never less than a minute");
  const reset = await after(403, { "x-ratelimit-remaining": "0", "x-ratelimit-reset": String(Math.ceil(Date.now() / 1000) + 600) });
  assert.ok(reset >= 599_000 && reset <= 601_000, `a primary limit waits for its reset: ${reset}`);
  assert.equal(await after(429, { "retry-after": "86400" }), 60 * MIN, "never more than an hour");
  const w = world();
  fiveDocs(w);
  // A 403 that says nothing of a limit is a refusal: it pauses, and keeps no wait.
  w.tap({ before: (req, path) => (req.method === "POST" && path.endsWith("/git/trees") ? { status: 403, headers: {}, body: "{}" } : undefined) });
  await w.pass();
  assert.deepEqual([w.conn().state, w.conn().reason, w.conn().retryAt], ["paused", "write-refused", undefined]);
});

test("the fake's compare lists a declared rename and a same-SHA move as renamed, with previous_filename, and says diverged for anything but a fast-forward", async () => {
  const w = world();
  const ask = async (path) => {
    const res = await w.gh.transport({ method: "GET", url: `https://api.github.com/repositories/101/${path}`, headers: { Authorization: "Bearer t" } });
    return { status: res.status, body: JSON.parse(res.body) };
  };
  const compare = async (base, head) => (await ask(`compare/${base}...${head}`)).body;
  w.push({ "docs/a.md": "# A\n", "docs/m.md": "# Moves\n", "docs/gone.md": "# Gone\n" });
  const first = w.head().sha;
  w.push({ "docs/m.md": null, "docs/moved.md": "# Moves\n", "docs/a.md": "# A, edited\n", "docs/gone.md": null, "docs/new.md": "# New\n" });
  const second = w.head().sha;
  const same = await compare(first, second);
  assert.equal(same.status, "ahead");
  assert.deepEqual(same.files, [
    { filename: "docs/a.md", status: "modified" },
    { filename: "docs/gone.md", status: "removed" },
    { filename: "docs/moved.md", status: "renamed", previous_filename: "docs/m.md" },
    { filename: "docs/new.md", status: "added" },
  ]);
  w.push({ "docs/a.md": null, "docs/b.md": "# B, and different\n" }, { message: "Rename a", renames: { "docs/a.md": "docs/b.md" } });
  assert.equal(w.commits()[0].message, "Rename a");
  assert.deepEqual((await compare(second, w.head().sha)).files, [{ filename: "docs/b.md", status: "renamed", previous_filename: "docs/a.md" }]);
  assert.deepEqual(await compare(second, second), { ...(await compare(second, second)), status: "identical", files: [] });
  assert.equal((await compare(w.head().sha, first)).status, "diverged", "the base is ahead of the head");
  assert.equal((await compare("main", "main")).status, "identical", "a branch name stands for its head");
  assert.equal((await ask(`compare/${first}...${"e".repeat(40)}`)).status, 404);
  w.gh.deleteBranch(101, "main");
  assert.equal((await ask("branches/main")).status, 404);
});

test("a 403 saying \"secondary rate limit\" with no headers is transient and waits 60 s, kept as retryAt and with no pause", async () => {
  const w = world();
  fiveDocs(w);
  const message = "You have exceeded a secondary rate limit. Please wait a few minutes before you try again.";
  w.tap({ before: (req, path) => (req.method === "POST" && path.endsWith("/git/trees") ? { status: 403, headers: {}, body: JSON.stringify({ message }) } : undefined) });
  await assert.rejects(w.pass(), (e) => e.name === "GithubError" && e.permanent === false && e.retryAfter === 60);
  assert.equal(w.conn().retryAt.toMillis() - w.clock, 60_000);
  assert.deepEqual([w.conn().state, w.conn().reason], ["active", undefined], "it is a wait, not a pause");
  assert.equal(w.head().sha, BASE);
});

test("the ref PATCH waits out the second after the last POST, and the wait falls before the last visibility read, never between it and the move", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  const log = [];
  w.tap({
    before: (req, path) => {
      if (req.method === "POST" && path.endsWith("/git/commits")) log.push(["POST commits", w.clock]);
      if (req.method === "GET" && /\/repositories\/101$/.test(path)) log.push(["GET repo", w.clock]);
      if (req.method === "PATCH") log.push(["PATCH", w.clock]);
    },
  });
  await w.pass({ sleep: async (ms) => { log.push(["sleep", w.clock]); w.slept.push(ms); w.clock += ms; } });
  const names = log.map(([n]) => n);
  const patch = names.indexOf("PATCH");
  assert.ok(patch > 0, "the branch moved");
  const commit = names.lastIndexOf("POST commits", patch);
  assert.deepEqual(names.slice(commit, patch + 1), ["POST commits", "sleep", "GET repo", "PATCH"], "the second is waited out before the last read");
  assert.ok(log[patch][1] - log[commit][1] >= 1000, "the PATCH comes a second after the commit POST");
  assert.equal(log[patch][1], log[patch - 1][1], "no time passes between the last visibility read and the move");
  assert.equal(w.files()["docs/plan.md"], "# Plan\n");
});

test("a pass while retryAt lies ahead asks GitHub nothing and is thrown; once it has passed, the pass sends", async () => {
  const w = world();
  fiveDocs(w);
  w.store.get(CONN).retryAt = Timestamp.fromMillis(w.clock + 2 * MIN);
  w.clock += MIN;
  await assert.rejects(w.pass(), (e) => e.name === "GithubError" && e.permanent === false && e.retryAfter === 60);
  await assert.rejects(w.kick("op", "hb", "syncNow"), (e) => e.name === "GithubError", "Sync now waits too");
  assert.equal(w.gh.requests.length, 0, "GitHub was asked nothing, not even for a token");
  assert.equal(w.conn().lease, undefined);
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(w.files(), FIVE);
});

test("blob, tree and commit POSTs start at least a second after the last one ended, the waits counting against the pass's clock", async () => {
  const w = world();
  w.publish("pics", "hb", { title: "Pics", files: { "index.md": "# Pics\n", "index.html": "<p>x</p>", "a.png": Buffer.from([0, 1, 2]), "b.png": Buffer.from([0, 1, 3]), "c.png": Buffer.from([0, 1, 4]) }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  const posts = [];
  w.tap({ before: (req, path) => { if (req.method === "POST" && /\/git\/(blobs|trees|commits)$/.test(path)) posts.push([path.split("/").pop(), w.clock]); } });
  const start = w.clock;
  await w.pass({ sleep: async (ms) => { w.slept.push(ms); w.clock += ms; } });
  assert.deepEqual(posts.map(([what]) => what), ["blobs", "blobs", "blobs", "trees", "commits"]);
  for (let i = 1; i < posts.length; i++) assert.ok(posts[i][1] - posts[i - 1][1] >= 1000, `POST ${i} came ${posts[i][1] - posts[i - 1][1]} ms after the last`);
  assert.equal(posts[0][1], start, "the first waits for nothing");
  assert.deepEqual(w.slept, [1000, 1000, 1000, 1000, 1000, 1000, 1000], "then the ref PATCH's, a second after the commit, and each commit status's, a second after the last write");
  assert.equal(w.files()["docs/pics/a.png"], "\u0000\u0001\u0002");
});

test("a folder made less public after the cycle's check, while its repository is public, pauses at gathering: nothing of it is read or sent, its files and records stay, and the other folder's change goes", async () => {
  const w = world({ maps: ["hb", "ben"] });
  Object.assign(w.gh.state.repos[7][0], { visibility: "public", private: false });
  Object.assign(w.store.get(CONN), { visibility: "public", private: false });
  for (const id of ["hb", "ben-notes"]) Object.assign(w.store.get(`folders/${id}`), { visibility: "public", reach: [{ folderId: id, visibility: "public", expiresAt: null }] });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("keys", "hb", { title: "Keys", files: { "index.md": "# Keys\n", "index.html": "<p>Keys</p>", "AGENTS.md": `Deploy with ${token()}\n` }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  w.publish("bens", "ben-notes", { title: "Bens", by: "ben", ...md("# Ben's\n") });
  await w.pass();
  assert.deepEqual(w.files(), { "README.md": README, "ben/bens.md": "# Ben's\n", "docs/plan.md": "# Plan\n" });
  const attention = w.mapping("hb").attention;
  assert.equal(attention.length, 1);
  const record = JSON.stringify(w.item("plan"));
  w.clock += MIN;
  w.publish("plan", "hb", { ...md("# Plan, made private\n") });
  w.publish("bens", "ben-notes", { by: "ben", ...md("# Ben's, second\n") });
  // The cycle reads the folder for its own check, then gathering reads it again: it turns private between the two.
  const realCollection = w.db.collection.bind(w.db);
  const sentBefore = w.gh.requests.length;
  let hbReads = 0;
  const wrap = (target, handlers) => new Proxy(target, { get: (t, prop) => (Object.hasOwn(handlers, prop) ? handlers[prop] : typeof t[prop] === "function" ? t[prop].bind(t) : t[prop]) });
  w.db.collection = (name) => {
    const c = realCollection(name);
    if (name !== "folders") return c;
    return wrap(c, {
      doc: (id) => {
        const d = c.doc(id);
        return id !== "hb" ? d : wrap(d, { get: async () => { if (++hbReads === 2) Object.assign(w.store.get("folders/hb"), { visibility: "private", reach: [] }); return d.get(); } });
      },
    });
  };
  await w.pass();
  w.db.collection = realCollection;
  assert.ok(hbReads >= 2);
  const trees = w.gh.requests.slice(sentBefore).filter((r) => r.method === "POST" && r.path.endsWith("/git/trees"));
  assert.equal(trees.length, 1);
  assert.ok(!JSON.stringify(trees[0].json).includes("docs/"), "no tree named anything of the folder");
  assert.ok(!w.bucket.downloads.includes(`docs/plan/blobs/${sha256("# Plan, made private\n")}`), "its new version was never read");
  assert.deepEqual(w.files(), { "README.md": README, "ben/bens.md": "# Ben's, second\n", "docs/plan.md": "# Plan\n" }, "its file stays as it was, and the other folder's change landed");
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason, w.store.get("folders/hb").sync.reason], ["paused", "visibility", "visibility"]);
  assert.equal(w.mapping("ben-notes").state, "connected");
  assert.equal(JSON.stringify(w.item("plan")), record, "its record stays, owning its paths");
  assert.deepEqual(w.mapping("hb").attention, attention, "and its attention list stays");
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/plan.md"]);
});

test("the second GitHub asks for is waited out before the repository is read, so the read, the lease check and the commit follow one another, on the first loop and after a restart", async () => {
  const w = world();
  fiveDocs(w);
  await w.pass();
  w.publish("plan", "hb", md("# Plan, second\n"));
  w.publish("welcome", "hb", md("# Welcome back\n"));
  const log = [];
  let pushed = false;
  w.tap({
    before: (req, path) => {
      if (req.method === "GET" && /\/repositories\/101$/.test(path)) log.push("GET repo");
      if (req.method === "POST" && /\/git\/(trees|commits)$/.test(path)) log.push(`POST ${path.split("/").pop()}`);
      if (req.method === "POST" && path.endsWith("/git/commits") && !pushed) {
        pushed = true;
        w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
      }
    },
  });
  w.clock += MIN;
  await w.pass({ sleep: async (ms) => { log.push("sleep"); w.slept.push(ms); w.clock += ms; } });
  const commits = log.flatMap((e, i) => (e === "POST commits" ? [i] : []));
  assert.equal(commits.length, 3, "the first loop and the restart each made a commit, and so did the pull request for the plan changed on both sides");
  for (const i of commits) assert.deepEqual(log.slice(i - 2, i + 1), ["sleep", "GET repo", "POST commits"], `the log: ${log.join(", ")}`);
});

test("a repository turning public before the commit is made makes no commit at all: GitHub could serve an unreferenced commit by its SHA", async () => {
  const w = world();
  fiveDocs(w);
  w.tap({ after: (req, path) => { if (req.method === "POST" && path.endsWith("/git/trees")) Object.assign(w.gh.state.repos[7][0], { visibility: "public", private: false }); } });
  await w.pass();
  assert.equal(w.asked("POST", "/git/trees").length, 1);
  assert.equal(w.asked("POST", "/git/commits").length, 0, "no commit was made");
  assert.equal(w.head().sha, BASE);
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason, w.conn().visibility, w.conn().pending], ["paused", "visibility", "public", undefined]);
  assert.equal(w.items().length, 0);
});

test("a repository turning public once the blobs are up makes no tree: GitHub serves a tree, and the blobs it names, by a few characters of its SHA", async () => {
  const w = world();
  picture(w);
  w.tap({ after: (req, path) => { if (req.method === "POST" && path.endsWith("/git/blobs")) Object.assign(w.gh.state.repos[7][0], { visibility: "public", private: false }); } });
  await w.pass();
  assert.equal(w.asked("POST", "/git/blobs").length, 1);
  assert.equal(w.asked("POST", "/git/trees").length, 0, "no tree was made");
  assert.equal(w.asked("POST", "/git/commits").length, 0);
  assert.equal(w.head().sha, BASE);
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason, w.conn().visibility, w.conn().pending], ["paused", "visibility", "public", undefined]);
});

test("blobs going up read again once ten seconds have passed since the read that let them, and a repository turned public meanwhile gets no more", async () => {
  const { RECHECK_MS } = require("../lib/lib/github/commit.js");
  const w = world();
  bins(w, "media", 3);
  let flipped = false;
  w.tap({
    after: (req, path) => {
      if (flipped || req.method !== "POST" || !path.endsWith("/git/blobs")) return;
      flipped = true;
      Object.assign(w.gh.state.repos[7][0], { visibility: "public", private: false });
      w.clock += RECHECK_MS;
    },
  });
  await w.pass();
  assert.equal(w.asked("POST", "/git/blobs").length, 1, "the second blob read first, and went nowhere");
  assert.equal(w.asked("POST", "/git/trees").length, 0);
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason], ["paused", "visibility"]);
});

test("blobs sent within ten seconds of a read go on without reading again: the repository is read by the cycle, before the first blob, the tree, the commit and the move", async () => {
  const w = world();
  bins(w, "media", 3);
  await w.pass();
  assert.equal(w.asked("POST", "/git/blobs").length, 3);
  assert.equal(w.asked("GET", "/repositories/101").filter((r) => r.path === "/repositories/101").length, 5);
});

test("a second pass with nothing new reads no document again to write its status: what the tree's listing read says it needs nothing", async () => {
  const { countOps } = require("./opcount.js");
  const w = world();
  for (let i = 0; i < 30; i++) w.publish(`d${String(i).padStart(2, "0")}`, "hb", { title: `Doc ${i}`, ...md(`# Doc ${i}\n`) });
  w.publish("keys", "hb", { title: "Keys", files: { "index.md": "# Keys\n", "index.html": "<p>Keys</p>", "AGENTS.md": `Deploy with ${token()}\n` }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  await w.pass();
  assert.deepEqual(stateOf(w, "keys"), ["refused", "credential", "docs/keys"]);
  w.clock += MIN;
  const ops = countOps(w.db);
  await w.run(() => reconcile().runPass(ops.db, C, { bucket: w.bucket, now: () => w.clock, sleep: async () => {} }));
  assert.deepEqual(ops.log().filter((l) => /^read docs\/[^/?]+$/.test(l)), []);
  // A status that does need writing is still read where it is written.
  w.store.get("docs/d07").sync.state = "held";
  w.clock += MIN;
  ops.reset();
  await w.run(() => reconcile().runPass(ops.db, C, { bucket: w.bucket, now: () => w.clock, sleep: async () => {} }));
  assert.deepEqual(ops.log().filter((l) => /^read docs\/[^/?]+$/.test(l)), ["read docs/d07"]);
  assert.deepEqual(stateOf(w, "d07"), ["synced", undefined, "docs/doc-7.md"]);
});

test("a tree lists its deletions before anything it adds, whatever their paths", async () => {
  const w = world();
  fiveDocs(w);
  await w.pass();
  // From the root into Guides: the new path sorts before the old one.
  w.store.get("docs/plan").folderId = "guides";
  w.clock += MIN;
  await w.pass();
  const entries = w.asked("POST", "/git/trees").at(-1).json.tree;
  assert.deepEqual(entries.map((e) => [e.path, e.sha === null]), [["docs/plan.md", true], ["docs/Guides/plan.md", false]]);
  assert.equal(w.files()["docs/Guides/plan.md"], "# Plan\n");
});

// --- Byte budgets of a record ------------------------------------------------------------

/** A document of `n` small files, each ten folders of 240 bytes deep, so its record weighs about n * 2,580 bytes and a commit of it stays under the 300 paths. */
function wide(id, n) {
  const deep = Array.from({ length: 10 }, (_, i) => String(i).repeat(240)).join("/");
  const files = { "index.html": "<p>x</p>" };
  for (let i = 0; i < n; i++) files[`${deep}/f${String(i).padStart(3, "0")}.txt`] = `${id} ${i}\n`;
  return { title: id, files, format: "html", entry: "index.html" };
}

test("two documents whose records weigh 300 KiB each go in two loops", async () => {
  const w = world();
  // 120 files weigh about 120 * 2,580 bytes: 302 KiB each, 604 KiB together, and 240 paths, under the 300 a commit holds.
  w.publish("a-one", "hb", wide("a-one", 120));
  w.publish("b-two", "hb", wide("b-two", 120));
  const pendings = [];
  w.tap({ before: (req) => { if (req.method === "PATCH") pendings.push(structuredClone(w.conn().pending)); } });
  const before = w.commits().length;
  for (let k = 0; k < 5 && (k === 0 || w.conn().dirty); k++) await w.pass();
  assert.equal(w.commits().length, before + 2, "two commits");
  assert.deepEqual(pendings.map((p) => p.items.length), [1, 1]);
});

test("a document whose record weighs 700 KiB goes alone, in one commit", async () => {
  const w = world();
  w.publish("big", "hb", wide("big", 280));
  w.publish("small", "hb", { title: "Small", ...md("# Small\n") });
  for (let k = 0; k < 5 && (k === 0 || w.conn().dirty); k++) await w.pass();
  assert.equal(Object.keys(w.files()).filter((f) => f.startsWith("docs/big/")).length, 281, "all of it went");
  assert.equal(w.commits().length, 3, "the first export, then the big one's commit, then the small one's: nothing else shares the big one's");
});

test("a document whose paths weigh over 768 KiB is refused paths-too-long: nothing of it is written, and its old record stays", async () => {
  const w = world();
  w.publish("deep", "hb", md("# Deep\n"));
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  const was = structuredClone(w.item("deep"));
  assert.ok(was);
  // 2,000 files, each three folders of 120 bytes deep: 2,000 * (about 380 + 42, and a SHA-256 key of 64 + 55) is over 768 KiB.
  const deep = ["a", "b", "c"].map((c) => c.repeat(120)).join("/");
  const files = {};
  for (let i = 0; i < 2000; i++) files[`${deep}/f${String(i).padStart(4, "0")}.txt`] = `${i}\n`;
  w.publish("deep", "hb", { files: { ...files, "index.html": "<p>x</p>" }, format: "html", entry: "index.html" });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "deep").slice(0, 2), ["refused", "paths-too-long"]);
  const { path, paths, version, commit } = w.item("deep");
  assert.deepEqual({ path, paths, version, commit }, { path: was.path, paths: was.paths, version: was.version, commit: was.commit }, "its old record stays");
  assert.ok(Object.keys(w.files()).every((p) => !p.includes("aaaaa")), "nothing of it was written");
  assert.equal(w.doc("plan").sync.state, "synced");
});

// --- What the records say for the screens (stage 3c) -----------------------------------------

test("publishing a second version after the first synced makes the next pass write sync.version, with the state unchanged", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  assert.equal(w.doc("plan").sync.version, "v1");
  w.publish("plan", "hb", md("# Plan, again\n"));
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/plan.md"]);
  assert.equal(w.doc("plan").sync.version, "v2");
});

test("a partial too-large document names the file in sync.detail, and one refused name-clash writes no detail", async () => {
  const w = world();
  w.publish("film", "hb", { title: "Film", files: { "index.md": "# Film\n", "index.html": "<p>Film</p>", "video.mp4": "x" }, format: "markdown", entry: "index.html", sourceEntry: "index.md", sizes: { "video.mp4": 150 * 1024 * 1024 } });
  w.publish("one", "hb", { title: "One", ...md("# One\n") });
  w.publish("two", "hb", { title: "Two", ...md("# Two\n") });
  w.doc("one").fileName = "same.md";
  w.doc("two").fileName = "same.md";
  await w.pass();
  assert.deepEqual(w.doc("film").sync.detail, ["docs/film/video.mp4"]);
  const clashed = ["one", "two"].filter((d) => w.doc(d).sync.reason === "name-clash");
  assert.equal(clashed.length, 1, "one of the two lost the name");
  assert.equal(Object.hasOwn(w.doc(clashed[0]).sync, "detail"), false, "the detail of a name-clash is another document's id, and is never written");
  assert.equal(Object.hasOwn(w.doc("film").sync, "reason"), true);
});

test("a detail holds at most five entries of at most 300 characters, and is cleared with the status", async () => {
  const w = world();
  const long = "é".repeat(400);
  const files = { "index.md": "# Odd\n", "index.html": "<p>Odd</p>" };
  const sizes = {};
  for (let i = 0; i < 7; i++) {
    files[`big${i}.bin`] = "x";
    sizes[`big${i}.bin`] = 150 * 1024 * 1024;
  }
  w.publish("odd", "hb", { title: "Odd", files, format: "markdown", entry: "index.html", sourceEntry: "index.md", sizes });
  w.publish("long", "hb", { title: long.slice(0, 10), files: { "index.md": "# L\n", "index.html": "<p>L</p>", [`${long}.bin`]: "x" }, format: "markdown", entry: "index.html", sourceEntry: "index.md", sizes: { [`${long}.bin`]: 150 * 1024 * 1024 } });
  await w.pass();
  assert.equal(w.doc("odd").sync.detail.length, 5);
  assert.ok(w.doc("long").sync.detail.every((d) => [...d].length <= 300));
  assert.equal([...w.doc("long").sync.detail[0]].length, 300);
  w.doc("odd").trashed = { at, by: "u-ana", batch: "b1" };
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(w.doc("odd").sync, { ...IN("hb"), sent: true }, "state, reason, path, detail, version and at all went, and that it was sent stays");
});

test("M-7: a document in a subfolder that went to the Trash loses its status, and one that has gone to another connection is left alone", async () => {
  const w = world();
  w.publish("setup", "guides", { title: "Setup", ...md("# Setup\n") });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  assert.equal(w.doc("setup").sync.state, "synced");
  assert.equal(w.files()["docs/Guides/setup.md"], "# Setup\n");
  w.store.get("folders/guides").trashed = { at, by: "u-ana", batch: "b1" };
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/Guides/setup.md"], undefined, "the file is gone from the repository");
  assert.deepEqual(w.doc("setup").sync, { ...IN("hb"), sent: true }, "and so is its status, the marker staying, and that it was sent");
  assert.equal(w.doc("plan").sync.state, "synced");

  // The same, for a document whose marker is another connection's by the time the pass clears: it is not touched.
  const x = world();
  x.publish("setup", "guides", { title: "Setup", ...md("# Setup\n") });
  await x.pass();
  x.store.get("folders/guides").trashed = { at, by: "u-ana", batch: "b1" };
  const elsewhere = { root: "other", conn: "other-conn", state: "synced", path: "kept", version: "v1", at };
  x.doc("setup").sync = elsewhere;
  x.clock += MIN;
  await x.pass();
  assert.deepEqual(x.doc("setup").sync, elsewhere);
});

test("sync.sent is written once with a document's first record, a pass heals a status without it, it survives a status cleared by a trashed folder, and a document never sent never has it", async () => {
  const w = world();
  w.publish("setup", "guides", { title: "Setup", ...md("# Setup\n") });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  assert.equal(w.doc("setup").sync.sent, undefined, "nothing says sent before the first pass");
  await w.pass();
  assert.equal(w.doc("setup").sync.sent, true);
  assert.equal(w.doc("plan").sync.sent, true);
  // A status written by a writer that doesn't say `sent` (the folder-paused hold is one) holds a version and no `sent`: the next pass heals it, and the one after leaves the record alone.
  delete w.doc("plan").sync.sent;
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("plan").sync.sent, true, "the next pass says it");
  const healed = { ...w.doc("plan").sync };
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(w.doc("plan").sync, healed, "a later pass leaves the record alone, its time included");
  // Its status cleared by the folder going to the Trash: sent stays, nothing else does.
  w.store.get("folders/guides").trashed = { at, by: "u-ana", batch: "b1" };
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(w.doc("setup").sync, { ...IN("hb"), sent: true });
  // A status cleared while it holds a version and no `sent` keeps its line too: the clear says it.
  const old = world();
  old.publish("setup", "guides", { title: "Setup", ...md("# Setup\n") });
  await old.pass();
  delete old.doc("setup").sync.sent;
  old.store.get("folders/guides").trashed = { at, by: "u-ana", batch: "b1" };
  old.clock += MIN;
  await old.pass();
  assert.deepEqual(old.doc("setup").sync, { ...IN("hb"), sent: true });
  // A document that never had a record has none to say.
  const fresh = world();
  fresh.publish("setup", "guides", { title: "Setup", ...md("# Setup\n") });
  fresh.store.get("folders/guides").trashed = { at, by: "u-ana", batch: "b1" };
  await fresh.pass();
  assert.equal(fresh.doc("setup").sync.sent, undefined);
});

/** Sixty documents beneath a folder whose name GitHub can't use, so each is refused. */
function refusedSixty(w) {
  w.store.set("folders/q1", folder("q1", "Q1: plans", "hb", ["hb"], "ana", { sync: IN("hb") }));
  for (let i = 0; i < 60; i++) w.publish(`d${String(i).padStart(2, "0")}`, "q1", { title: `D${i}`, ...md(`# D${i}\n`) });
}

test("Review Focus 5: sixty refused documents in one subfolder roll up to 60 on the mapping and its root, whose attention list holds 50", async () => {
  const w = world();
  refusedSixty(w);
  await w.pass();
  assert.equal(w.mapping("hb").attention.length, 50);
  assert.deepEqual(w.mapping("hb").rollup, { count: 60, folders: { q1: 60 } });
  assert.deepEqual(w.store.get("folders/hb").sync.attention, { count: 60, folders: { q1: 60 } });
  assert.equal(w.store.get("folders/hb").sync.visibility, "private", "the repository's visibility follows its connection");
});

test("nested folders count up the chain to, and not including, the root; a document in the root counts only in the total", async () => {
  const w = world();
  w.store.set("folders/a", folder("a", "A: x", "hb", ["hb"], "ana", { sync: IN("hb") }));
  w.store.set("folders/b", folder("b", "b", "a", ["hb", "a"], "ana", { sync: IN("hb") }));
  w.publish("one", "a", { title: "One", ...md("# One\n") });
  w.publish("two", "b", { title: "Two", ...md("# Two\n") });
  w.publish("three", "b", { title: "Three", ...md("# Three\n") });
  w.publish("fine", "hb", { title: "Fine", ...md("# Fine\n") });
  await w.pass();
  assert.deepEqual(w.mapping("hb").rollup, { count: 3, folders: { a: 3, b: 2 } });
});

test("a rollup keeps 500 folders, the highest counts first and then by id", () => {
  const { rollupOf } = require("../lib/lib/github/outbound.js");
  const items = {};
  const parents = new Map();
  for (let i = 0; i < 600; i++) {
    const f = `f${String(i).padStart(3, "0")}`;
    parents.set(f, "root");
    items[`d${i}`] = { root: "root", folder: f, state: "refused", reason: "credential", path: `p${i}`, paths: {}, version: null };
  }
  // Ten more in the last folder, so it must come first.
  for (let i = 0; i < 10; i++) items[`x${i}`] = { root: "root", folder: "f599", state: "held", reason: "changed-on-github", path: `x${i}`, paths: {}, version: null };
  items.ok = { root: "root", folder: "f000", state: "synced", path: "ok", paths: {}, version: "v1" };
  const r = rollupOf(items, parents).get("root");
  assert.equal(r.count, 610, "the total counts every document, kept folders or not");
  const keys = Object.keys(r.folders);
  assert.equal(keys.length, 500);
  assert.deepEqual(keys.slice(0, 2), ["f599", "f000"]);
  assert.equal(r.folders.f599, 11);
  assert.equal(r.folders.f498, 1);
  assert.equal(r.folders.f499, undefined, "ties are cut by id");
});

test("a page that isn't synced counts in the rollup under its folder, and in the attention list with no docId, at most 50 in all, in path order", () => {
  const { rollupOf, attentionOf, ATTENTION_CAP } = require("../lib/lib/github/outbound.js");
  const parents = new Map([["a", "root"], ["b", "a"]]);
  const items = {
    d1: { root: "root", folder: "b", state: "held", reason: "changed-on-github", path: "docs/a/b/d1.md", paths: {}, version: null },
    ok: { root: "root", folder: "a", state: "synced", path: "docs/a/ok.md", paths: {}, version: "v1" },
  };
  const pages = [
    { root: "root", path: "docs/a/b/c.md", state: "refused", reason: "credential-on-github", detail: ["docs/a/b/c.md"], folder: "b" },
    { root: "root", path: "docs/README.md", state: "refused", reason: "not-a-template", folder: "root" },
    { root: "other", path: "x/y.md", state: "held", reason: "unreadable-on-github", detail: ["x/y.md"], folder: "other" },
  ];
  assert.deepEqual(rollupOf(items, parents, pages).get("root"), { count: 3, folders: { a: 2, b: 2 } });
  assert.deepEqual(rollupOf(items, parents, pages).get("other"), { count: 1, folders: {} });
  assert.deepEqual(rollupOf(items, parents).get("root"), { count: 1, folders: { a: 1, b: 1 } }, "without pages, as before");
  assert.deepEqual(attentionOf(items, pages).filter((a) => a.root === "root"), [
    { root: "root", state: "refused", reason: "not-a-template", path: "docs/README.md", folder: "root" },
    { root: "root", state: "refused", reason: "credential-on-github", path: "docs/a/b/c.md", detail: ["docs/a/b/c.md"], folder: "b" },
    { root: "root", docId: "d1", state: "held", reason: "changed-on-github", path: "docs/a/b/d1.md" },
  ]);
  const many = Array.from({ length: 60 }, (_, n) => ({ root: "root", path: `docs/p${String(n).padStart(2, "0")}.md`, state: "refused", reason: "link-on-github", folder: "root" }));
  const capped = attentionOf(items, many);
  assert.equal(capped.length, ATTENTION_CAP);
  assert.equal(capped[0].path, "docs/a/b/d1.md");
  assert.equal(rollupOf(items, parents, many).get("root").count, 61, "the count is exact, whatever the list holds");
});

test("a mapping that plans no new files in a loop keeps the pages it last said don't come in, in its list and its rollup", async () => {
  const w = world();
  for (const id of ["hb", "guides"]) w.store.get(`folders/${id}`).kind = "template";
  w.mapping("hb").space = "template";
  w.push({ "docs/README.md": "# Templates\n", "docs/memo.md": "# [Memo]\n" });
  await w.pass();
  const said = (w.mapping("hb").attention ?? []).filter((a) => a.docId === undefined);
  assert.deepEqual(said, [{ state: "refused", reason: "not-a-template", path: "docs/README.md", folder: "hb" }]);
  const rollup = w.mapping("hb").rollup;
  assert.deepEqual(rollup, { count: 1, folders: {}, notSynced: { count: 1, folders: {} } });
  // GitHub edits the template: the loop that brings the edit home plans no new files, and the send keeps what was said.
  w.push({ "docs/memo.md": "# [Memo]\n\n[Body]\n" });
  w.clock += MIN;
  const writes = [];
  const own = w.store.set;
  w.store.set = function (key, value) {
    if (key === `${CONN}/mappings/hb`) writes.push(JSON.stringify([value.attention, value.rollup]));
    return own.call(w.store, key, value);
  };
  await w.pass();
  w.store.set = own;
  assert.equal(w.doc("memo").currentVersion, "v2", "the edit came in");
  assert.deepEqual((w.mapping("hb").attention ?? []).filter((a) => a.docId === undefined), said);
  assert.deepEqual(w.mapping("hb").rollup, rollup);
  assert.ok(writes.every((x) => x === JSON.stringify([said, rollup])), `never written without it: ${writes}`);
});

test("once everything is fixed, the rollup and the root's attention are absent", async () => {
  const w = world();
  refusedSixty(w);
  await w.pass();
  assert.ok(w.store.get("folders/hb").sync.attention);
  w.store.get("folders/q1").name = "Q1";
  w.clock += MIN;
  await w.pass();
  assert.equal(Object.hasOwn(w.mapping("hb"), "rollup"), false);
  assert.equal(Object.hasOwn(w.mapping("hb"), "attention"), false);
  assert.equal(Object.hasOwn(w.store.get("folders/hb").sync, "attention"), false);
});

test("a rollup that shrinks drops the folders it no longer names, and a root whose rollup is unchanged is not written again", async () => {
  const w = world();
  w.store.set("folders/a", folder("a", "A: x", "hb", ["hb"], "ana", { sync: IN("hb") }));
  w.store.set("folders/z", folder("z", "Z: x", "hb", ["hb"], "ana", { sync: IN("hb") }));
  w.publish("one", "a", { title: "One", ...md("# One\n") });
  w.publish("two", "z", { title: "Two", ...md("# Two\n") });
  await w.pass();
  assert.deepEqual(w.store.get("folders/hb").sync.attention, { count: 2, folders: { a: 1, z: 1 } });
  w.store.get("folders/z").name = "Z";
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(w.store.get("folders/hb").sync.attention, { count: 1, folders: { a: 1 } }, "z is not left behind by the merge");
  const { countOps } = require("./opcount.js");
  const ops = countOps(w.db);
  w.clock += MIN;
  await w.run(() => reconcile().runPass(ops.db, C, { bucket: w.bucket, now: () => w.clock, sleep: async () => {} }));
  assert.equal(ops.writtenPaths().includes("folders/hb"), false, ops.log().join("\n"));
  assert.equal(ops.writtenPaths().includes(`${CONN}/mappings/hb`), false, ops.log().join("\n"));
});

test("a root's visibility follows its connection", async () => {
  const w = world();
  await w.pass();
  assert.equal(w.store.get("folders/hb").sync.visibility, "private");
  w.store.get(CONN).visibility = "internal";
  await w.run(() => reconcile().settleMapping(w.db, C, "hb"));
  assert.equal(w.store.get("folders/hb").sync.visibility, "internal");
});

// --- Each mapping reads its own part of the branch (stage 4a) -----------------------------------------

/** Every input the plan was given while `fn` ran. */
async function planned(fn) {
  const outbound = require("../lib/lib/github/outbound.js");
  const real = outbound.planOutbound;
  const inputs = [];
  outbound.planOutbound = (input, ...rest) => (inputs.push(input), real(input, ...rest));
  try {
    await fn();
  } finally {
    outbound.planOutbound = real;
  }
  return inputs;
}

/** A file on the branch's first tree, its bytes kept so the branch can be read back. */
function onFirstTree(w, path, text) {
  w.gh.state.blobs[`101:${gitSha(text)}`] = Buffer.from(text).toString("base64");
  w.gh.state.trees[`101:${TREE0}`].tree.push({ path, mode: "100644", type: "blob", sha: gitSha(text) });
}

const FIVE_IDS = ["welcome", "plan", "setup", "deploy", "notes"];
const gitWrites = (w) => w.gh.requests.filter((r) => r.method !== "GET" && r.path.includes("/git/")).length;

test("a pass reads only each mapping's part of the branch, however large the rest, and plans against nothing else", async () => {
  const w = world({ maps: ["hb", "ben"] });
  for (let i = 0; i < 10_000; i++) onFirstTree(w, `vendor/pkg-${String(i).padStart(5, "0")}/index.js`, `module.exports = ${i};\n`);
  onFirstTree(w, "docs/LICENSE", "MIT\n");
  onFirstTree(w, "ben/LICENSE", "MIT too\n");
  onFirstTree(w, "notes.md", "# Somebody else's\n");
  // GitHub would cut a listing of the whole branch short, so reading it would pause the connection.
  w.gh.state.trees[`101:${TREE0}`].truncated = [""];
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("ideas", "ben-notes", { title: "Ideas", ...md("# Ideas\n"), by: "ben" });
  const inputs = await planned(() => w.pass());
  assert.equal(w.conn().state, "active", w.conn().reason);
  assert.equal(w.files()["docs/plan.md"], "# Plan\n");
  assert.equal(w.files()["ben/ideas.md"], "# Ideas\n");
  const whole = w.gh.requests.filter((r) => r.method === "GET" && r.path.includes("/git/trees/") && r.path.endsWith("?recursive=1"));
  assert.equal(whole.length, 2, "docs and ben, each whole, and nothing else");
  assert.ok(whole.every((r) => !r.path.includes(TREE0)), "never the branch's whole tree");
  assert.deepEqual(Object.keys(inputs[0].github).sort(), ["ben/LICENSE", "docs/LICENSE"], "a file outside every mapping is never planned against");
});

test("a file where a mapping's folder should be holds its documents taken-on-github, and nothing is written", async () => {
  const w = world();
  w.push({ docs: "Not a folder\n" });
  fiveDocs(w);
  const head = w.head().sha;
  await w.pass();
  assert.equal(w.head().sha, head, "the branch stays");
  assert.equal(gitWrites(w), 0, "nothing sent");
  for (const id of FIVE_IDS) {
    assert.deepEqual(stateOf(w, id).slice(0, 2), ["held", "taken-on-github"], id);
    assert.deepEqual(w.doc(id).sync.detail, ["docs"], id);
  }
  assert.deepEqual(w.items(), [], "no record: nothing was agreed");
});

test("a file pushed under the mapping's folder spelled in another case holds a document it would collide with taken-on-github, and a folder by another name is never read", async () => {
  const w = world();
  w.push({ "Docs/x.md": "# X, as GitHub has it\n", "Other/y.md": "# Y\n" });
  w.publish("x", "hb", { title: "X", ...md("# X\n") });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  const listing = await w.gh.transport({ method: "GET", url: `https://api.github.com/repositories/101/git/trees/${w.head().tree}`, headers: {} });
  const other = JSON.parse(listing.body).tree.find((e) => e.path === "Other").sha;
  w.gh.requests.length = 0;
  await w.pass();
  assert.deepEqual(stateOf(w, "x"), ["held", "taken-on-github", "docs/x.md"]);
  assert.deepEqual(w.doc("x").sync.detail, ["Docs/x.md"]);
  assert.equal(w.files()["docs/x.md"], undefined, "nothing a clone would put on top of GitHub's file");
  assert.equal(w.files()["docs/plan.md"], "# Plan\n", "the rest goes");
  assert.ok(!w.gh.requests.some((r) => r.path.includes(other)), "Other is never read");
});

test("a branch gone from GitHub pauses the connection branch-gone and writes nothing; any kick tries again, and once it is back the pause clears and the change goes", async () => {
  const w = world();
  fiveDocs(w);
  await w.pass();
  const head = w.head();
  const records = () => JSON.stringify(w.items().sort().map((p) => w.store.get(p)));
  const statuses = () => JSON.stringify(FIVE_IDS.map((id) => w.doc(id).sync));
  const [hadRecords, hadStatuses, sent] = [records(), statuses(), gitWrites(w)];
  w.gh.deleteBranch(101, "main");
  w.publish("plan", "hb", md("# Plan 2\n"));
  w.clock += MIN;
  const lines = await logs(() => w.kick("webhook", "101", "push"));
  assert.equal(w.conn().state, "paused");
  assert.equal(w.conn().reason, "branch-gone");
  assert.equal(w.conn().triedAt.toMillis(), w.clock);
  assert.ok(lines.warn.includes(`[github] outbound paused: ${C} branch-gone`), lines.warn.join("\n"));
  assert.deepEqual(w.store.get("folders/hb").sync, ROOT("hb", "docs", "paused", { reason: "branch-gone", visibility: "private" }));
  assert.equal(gitWrites(w), sent, "nothing sent");
  assert.equal(records(), hadRecords, "every record as it was");
  assert.equal(statuses(), hadStatuses, "every status as it was");
  assert.ok(FIVE_IDS.every((id) => w.doc(id).trashed === undefined), "nothing put in the Trash");
  // Any kick reads the branch again: a person's edit here, with the branch still gone.
  w.clock += MIN;
  await w.kick();
  assert.equal(w.conn().reason, "branch-gone");
  assert.equal(w.conn().triedAt.toMillis(), w.clock);
  // Put back where it was, as GitHub's Restore does, which delivers a push.
  w.gh.state.branches[101].main = head;
  w.clock += MIN;
  await w.kick("webhook", "101", "push");
  assert.equal(w.conn().state, "active");
  assert.equal(w.conn().reason, undefined);
  assert.equal(w.conn().triedAt, undefined);
  assert.equal(w.store.get("folders/hb").sync.state, "connected");
  assert.equal(w.files()["docs/plan.md"], "# Plan 2\n");
});

test("a lasting refusal of the branch or a tree read pauses read-refused, tried again after ten minutes or on Sync now, and cleared once GitHub lets it read", async () => {
  const w = world();
  fiveDocs(w);
  const refusal = { status: 403, body: JSON.stringify({ message: "Resource not accessible by integration" }) };
  w.gh.state.fail["/repositories/101/branches/main"] = refusal;
  const lines = await logs(() => w.pass());
  assert.equal(w.conn().state, "paused");
  assert.equal(w.conn().reason, "read-refused");
  assert.ok(lines.warn.includes(`[github] outbound refused: ${C} read-refused`), lines.warn.join("\n"));
  assert.deepEqual(w.store.get("folders/hb").sync, ROOT("hb", "docs", "paused", { reason: "read-refused", visibility: "private" }));
  assert.equal(gitWrites(w), 0);
  assert.deepEqual(w.items(), []);
  const reads = () => w.asked("GET", "/branches/main").length;
  const n = reads();
  w.clock += 5 * MIN;
  await w.kick();
  assert.equal(reads(), n, "not within ten minutes");
  delete w.gh.state.fail["/repositories/101/branches/main"];
  w.gh.state.fail["/repositories/101/git/trees/"] = refusal;
  await w.kick("op", "101", "syncNow");
  assert.equal(reads(), n + 2, "Sync now at once: ingest's read, then the send's");
  assert.equal(w.conn().reason, "read-refused", "a tree refused is refused the same way");
  delete w.gh.state.fail["/repositories/101/git/trees/"];
  w.clock += 11 * MIN;
  await w.kick();
  assert.equal(w.conn().state, "active");
  assert.equal(w.conn().reason, undefined);
  assert.equal(w.conn().triedAt, undefined);
  assert.deepEqual(w.files(), FIVE);
});

test("the record estimate counts gitOf: a version stored under its own prefix, with as many long paths as the estimate admits, keeps its record inside Firestore's 1 MiB", async () => {
  const { itemRecordBytes, maxItemRecordBytes } = require("../lib/lib/github/send.js");
  const w = world();
  // Each file's path in the version is 256 bytes, the most a version holds (§24), and gitOf keeps it by its Storage key, which holds that path too.
  const deep = ["a", "b", "c"].map((c) => c.repeat(60)).join("/");
  const rel = (i) => `${deep}/${"f".repeat(65)}${String(i).padStart(4, "0")}.txt`;
  assert.equal(Buffer.byteLength(rel(0)), 256);
  const paths = (n) => ["docs/big/index.html", ...Array.from({ length: n }, (_, i) => `docs/big/${rel(i)}`)];
  const keys = (n) => ["docs/big/v1/index.html", ...Array.from({ length: n }, (_, i) => `docs/big/v1/${rel(i)}`)];
  let n = 1999;
  while (itemRecordBytes(paths(n), keys(n), GIT) > maxItemRecordBytes(GIT)) n -= 1;
  const files = { "index.html": "<!doctype html><title>Big</title>\n" };
  for (let i = 0; i < n; i++) files[rel(i)] = `${i}\n`;
  w.publish("big", "hb", { title: "Big", files, format: "html", entry: "index.html", legacy: true });
  await w.pass();
  assert.deepEqual(stateOf(w, "big"), ["synced", undefined, "docs/big"], "admitted: at the threshold, not over it");
  const record = w.item("big");
  assert.deepEqual(Object.keys(record.paths).sort(), paths(n).sort(), "the paths the estimate was worked out on");
  assert.deepEqual(Object.keys(record.gitOf).sort(), keys(n).sort(), "and the keys, each a Storage key");
  // What Firestore counts: the fields, the document's name (each part's bytes and one, and 16) and 32 more.
  const name = ["githubConnections", C, "items", "big"].reduce((s, part) => s + Buffer.byteLength(part) + 1, 16);
  const weight = storedBytes(record) + name + 32;
  assert.ok(weight < 1024 * 1024, `the record weighs ${weight} bytes, for ${n} files`);
  assert.ok(weight - itemRecordBytes(paths(n), keys(n), GIT) < 4096, "the estimate is the record but for its few other fields");
});

test("a document of 2,000 files with paths of 200 bytes, each kept by its SHA-256, is not refused paths-too-long", async () => {
  const w = world();
  const rel = (i) => `${"a".repeat(60)}/${"b".repeat(60)}/${"c".repeat(59)}-${String(i).padStart(4, "0")}.txt`;
  assert.equal(Buffer.byteLength(`docs/wide/${rel(0)}`), 200);
  const files = { "index.html": "<!doctype html><title>Wide</title>\n" };
  for (let i = 0; i < 1999; i++) files[rel(i)] = `${i}\n`;
  w.publish("wide", "hb", { title: "Wide", files, format: "html", entry: "index.html" });
  await w.pass();
  assert.deepEqual(stateOf(w, "wide"), ["synced", undefined, "docs/wide"]);
  assert.equal(Object.keys(w.item("wide").paths).length, 2000);
  assert.ok(storedBytes(w.item("wide")) < 1024 * 1024);
});

test("a commit's write-ahead record counts each document's main path, so documents of one file under long folder names keep it well inside 1 MiB", async () => {
  const w = world();
  // Seven folders of 250 bytes each under the root, and a hundred-character file name: paths of about 1,860 bytes, each twice in the record.
  let parent = "hb";
  const chain = ["hb"];
  for (let d = 0; d < 7; d++) {
    const id = `deep${d}`;
    w.store.set(`folders/${id}`, folder(id, String.fromCharCode(97 + d).repeat(250), parent, chain.slice(), "ana", { sync: IN("hb") }));
    chain.push(id);
    parent = id;
  }
  for (let i = 0; i < 300; i++) w.publish(`n${String(i).padStart(3, "0")}`, parent, { title: `${"x".repeat(94)}-${String(i).padStart(4, "0")}`, ...md(`# ${i}\n`) });
  const pendings = [];
  w.tap({ before: (req) => { if (req.method === "PATCH") pendings.push(structuredClone(w.conn().pending)); } });
  for (let k = 0; k < 10 && (k === 0 || w.conn().dirty); k++) await w.pass();
  assert.equal(Object.keys(w.files()).length, 301, "all of them went");
  for (const p of pendings) assert.ok(storedBytes(p) < 700 * 1024, `the write-ahead record weighs ${storedBytes(p)} bytes, for ${p.items.length} documents`);
  assert.equal(pendings.length, 3, "137 documents a commit: each one's path and main path weigh about 2 * (1,860 + 42)");
});

test("a commit's write-ahead weighs its items' shown copies and the connection's refused units against the record budget", async () => {
  const { recordBytes, MAX_COMMIT_RECORD_BYTES } = require("../lib/lib/github/send.js");
  /** What the write-ahead record and the refused units beside it on the connection weigh, as the budget counts them. */
  const weighed = ([pending, refusedUnits]) =>
    pending.items.reduce((n, it) => n + recordBytes(Object.keys(it.paths), GIT) + recordBytes([it.path], GIT) + (it.shown ? storedBytes(it.shown) : 0), 0) + (refusedUnits ? storedBytes(refusedUnits) : 0);
  /** Each write-ahead record as the branch moves, with the connection's refused units then. */
  const watch = (w) => {
    const seen = [];
    w.tap({ before: (req) => { if (req.method === "PATCH") seen.push([structuredClone(w.conn().pending), structuredClone(w.conn().refusedUnits)]); } });
    return seen;
  };
  const passes = async (w) => {
    for (let k = 0; k < 10 && (k === 0 || w.conn().dirty); k++) {
      w.clock += MIN;
      await w.pass();
    }
  };

  // Fifteen pages that came from GitHub alone, each showing the same 150 pictures under long names: the first by path writes them,
  // and each of the others names all 150 in its shown, about 43 KB, which its paths, its page alone, don't count.
  {
    const w = world();
    const rel = (i) => `img/${"a-picture-with-a-long-descriptive-name-".repeat(5)}${String(i).padStart(3, "0")}.png`;
    const pics = Object.fromEntries(Array.from({ length: 150 }, (_, i) => [rel(i), Buffer.concat([PNG, Buffer.from(String(i))])]));
    const text = (n, rev) => `# Page ${n}${rev}\n\n${Object.keys(pics).map((p) => `![](${p})`).join("\n")}\n`;
    const names = Array.from({ length: 15 }, (_, i) => `p${String(i).padStart(2, "0")}`);
    w.push({ ...Object.fromEntries(names.map((n) => [`docs/${n}.md`, text(n, "")])), ...Object.fromEntries(Object.entries(pics).map(([r, b]) => [`docs/${r}`, b])) });
    await passes(w);
    const ids = names.map((n) => [...w.store.entries()].find(([k, v]) => /^docs\/[^/]+$/.test(k) && v.fileName === `${n}.md`)?.[0].slice(5));
    assert.equal(ids.filter(Boolean).length, 15, "every page came in");
    assert.equal(Object.keys(w.item(ids[1]).shown.copies).length, 150, "each page after the first holds the pictures as copies");
    for (const [i, id] of ids.entries()) w.publish(id, "hb", loosePage(text(names[i], ", edited"), pics));
    const seen = watch(w);
    await passes(w);
    assert.equal(names.filter((n) => w.files()[`docs/${n}.md`]?.startsWith(`# Page ${n}, edited`)).length, 15, "every edit went");
    assert.ok(seen.length >= 2, `the copies alone take the fifteen past the budget, so they go in more than one commit: ${seen.length}`);
    for (const s of seen) assert.ok(weighed(s) <= MAX_COMMIT_RECORD_BYTES, `a write-ahead record weighs ${weighed(s)} with its copies, for ${s[0].items.length} pages`);
  }

  // Four decks of 300 files under long names, one file of each changed, beside the newest 200 refused units the connection keeps,
  // about 320 KB: the decks' records weigh about 83 KB each.
  {
    const dir = "quarterly-review-".repeat(11);
    const deck = (i, rev) => {
      const files = { "index.html": `<!doctype html><title>Deck ${i}</title><p>rev ${rev}</p>\n` };
      for (let j = 0; j < 299; j++) files[`${dir}/slide-image-with-a-long-name-${String(j).padStart(3, "0")}.svg`] = `<svg xmlns="http://www.w3.org/2000/svg"><!-- ${i}-${j} --></svg>\n`;
      return { files, format: "html", entry: "index.html" };
    };
    const digest = (s) => createHash("sha1").update(s).digest("hex");
    const unit = (k) => ({
      at: T0,
      blobs: digest(`blobs ${k}`),
      entry: { root: "hb", path: `docs/${dir}/refused-${k}.html`, state: "refused", reason: "credential-on-github", detail: Array.from({ length: 6 }, (_, j) => `docs/${dir}/refused-${k}/AGENTS-${j}.md`) },
    });
    const refusedUnits = Object.fromEntries(Array.from({ length: 200 }, (_, k) => [digest(`unit ${k}`), unit(k)]));
    const w = world({ conn: { refusedUnits } });
    for (let i = 0; i < 4; i++) w.publish(`deck${i}`, "guides", { title: `Deck ${i}`, ...deck(i, 1) });
    await passes(w);
    assert.equal(Object.keys(w.files()).length, 1 + 4 * 300, "the first export landed");
    for (let i = 0; i < 4; i++) w.publish(`deck${i}`, "guides", deck(i, 2));
    const seen = watch(w);
    await passes(w);
    assert.equal(Object.values(w.files()).filter((t) => t.includes("rev 2")).length, 4, "every change went");
    assert.deepEqual(w.conn().refusedUnits, refusedUnits, "the refused units are the connection's, untouched");
    assert.equal(seen.length, 2, "two decks a commit, beside the refused units");
    for (const s of seen) assert.ok(weighed(s) <= MAX_COMMIT_RECORD_BYTES, `a write-ahead record and the refused units weigh ${weighed(s)}, for ${s[0].items.length} decks`);
  }
});

test("a write-ahead record waits while the branch can't be read, and the pass that reads it again settles it", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  let lost = false;
  w.tap({ after: (req) => { if (req.method === "PATCH" && !lost) { lost = true; throw new TypeError("fetch failed", { cause: Object.assign(new Error("closed"), { code: "UND_ERR_SOCKET" }) }); } } });
  await assert.rejects(w.pass());
  const moved = w.head().sha;
  assert.equal(w.conn().pending.commit, moved, "the branch moved, and its answer was lost");
  setTransport(w.gh.transport);
  w.gh.state.fail["/repositories/101/branches/main"] = { status: 403, body: JSON.stringify({ message: "Resource not accessible by integration" }) };
  w.clock += MIN;
  await w.pass();
  assert.equal(w.conn().reason, "read-refused");
  assert.equal(w.conn().pending?.commit, moved, "kept: nothing could say whether the branch moved");
  delete w.gh.state.fail["/repositories/101/branches/main"];
  w.clock += MIN;
  await w.kick("op", "101", "syncNow");
  assert.equal(w.conn().state, "active");
  assert.equal(w.conn().pending, undefined);
  assert.equal(w.item("plan").commit, moved, "its records written for the commit that landed");
  assert.equal(w.commits().length, 2, "and nothing sent twice");
});

test("a write-ahead record waits while the branch is gone, through every pass, and the branch put back at its commit settles it", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  let lost = false;
  w.tap({ after: (req) => { if (req.method === "PATCH" && !lost) { lost = true; throw new TypeError("fetch failed", { cause: Object.assign(new Error("closed"), { code: "UND_ERR_SOCKET" }) }); } } });
  await assert.rejects(w.pass());
  const moved = w.head();
  assert.equal(w.conn().pending.commit, moved.sha, "the branch moved, and its answer was lost");
  setTransport(w.gh.transport);
  w.gh.deleteBranch(101, "main");
  w.clock += MIN;
  await w.pass();
  assert.equal(w.conn().reason, "branch-gone");
  assert.equal(w.conn().pending?.commit, moved.sha, "kept: nothing can say whether the branch moved");
  // Every kick reads the branch again, and the record outlives each of them.
  w.clock += MIN;
  await w.kick();
  assert.equal(w.conn().reason, "branch-gone");
  assert.equal(w.conn().pending?.commit, moved.sha, "still kept on the next pass");
  // Put back where it was, as GitHub's Restore does.
  w.gh.state.branches[101].main = moved;
  w.clock += MIN;
  await w.kick("webhook", "101", "push");
  assert.equal(w.conn().state, "active");
  assert.equal(w.conn().pending, undefined);
  assert.equal(w.item("plan").commit, moved.sha, "its records written for the commit that landed");
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/plan.md"]);
  assert.equal(w.commits().length, 2, "and nothing sent twice");
});

test("a document held for a paused folder keeps its file on GitHub while it is in the Trash, as the Trash page says, until that folder syncs again", async () => {
  // Moved in from the paused folder, whose record and file it still is.
  const moved = async () => {
    const w = world({ maps: ["hb", "ben"] });
    w.publish("ideas", "ben-notes", { title: "Ideas", ...md("# Ideas\n"), by: "ben" });
    await w.pass();
    Object.assign(w.mapping("ben-notes"), { state: "paused", reason: "by-owner" });
    Object.assign(w.doc("ideas"), { folderId: "hb", sync: { ...w.doc("ideas").sync, root: "hb" } });
    return w;
  };
  // Filed in the paused folder of a public repository, and public no longer.
  const listed = async () => {
    const w = world();
    await publicTravelInGuides(w);
    await w.pass();
    Object.assign(w.mapping("hb"), { state: "paused", reason: "by-owner" });
    w.doc("travel").visibility = "private";
    return w;
  };
  for (const [make, id, root, path] of [[moved, "ideas", "ben-notes", "ben/ideas.md"], [listed, "travel", "hb", "docs/Guides/travel.md"]]) {
    const w = await make();
    w.clock += MIN;
    await w.pass();
    assert.deepEqual(stateOf(w, id).slice(0, 2), ["held", "folder-paused"], id);
    const file = w.files()[path];
    assert.ok(file, path);
    w.doc(id).trashed = { at, by: "u-ben" };
    for (let i = 0; i < 2; i++) {
      w.clock += MIN;
      await w.pass();
      assert.equal(w.files()[path], file, `${id}: in the Trash, and its file stays while the folder is paused`);
      assert.deepEqual(stateOf(w, id).slice(0, 2), ["held", "folder-paused"], `${id}: and its status still says why`);
    }
    Object.assign(w.mapping(root), { state: "connected" });
    delete w.mapping(root).reason;
    w.clock += MIN;
    await w.pass();
    assert.equal(w.files()[path], undefined, `${id}: "for now": it goes once the folder syncs again`);
  }
});

test("a document moved in from a paused mapping waits for it, and moves once that mapping is sent again, leaving one copy", async () => {
  const w = world({ maps: ["hb", "ben"] });
  w.publish("ideas", "ben-notes", { title: "Ideas", ...md("# Ideas\n"), by: "ben" });
  await w.pass();
  assert.equal(w.files()["ben/ideas.md"], "# Ideas\n");
  Object.assign(w.mapping("ben-notes"), { state: "paused", reason: "by-owner" });
  // Moved into Handbook as a move within one connection leaves it: its marker names Handbook, its status as it was.
  Object.assign(w.doc("ideas"), { folderId: "hb", sync: { ...w.doc("ideas").sync, root: "hb" } });
  const record = JSON.stringify(w.item("ideas"));
  w.clock += MIN;
  w.gh.requests.length = 0;
  await w.pass();
  // Its record is Ben's paused folder's, which this pass leaves alone, and so it is left alone too (ruling R65).
  assert.deepEqual(Object.keys(w.files()).filter((p) => p !== "README.md"), ["ben/ideas.md"], "nothing is written, nor removed");
  assert.equal(JSON.stringify(w.item("ideas")), record, "its record stays its old folder's");
  // It says it waits for that folder, never that it is on GitHub where it syncs from now (ruling R70).
  assert.deepEqual(stateOf(w, "ideas"), ["held", "folder-paused", "ben/ideas.md"]);
  assert.deepEqual([w.doc("ideas").sync.detail, w.doc("ideas").sync.version], [["ben"], "v1"], "naming the paused folder by its path on the branch");
  assert.deepEqual(w.gh.requests.filter((r) => r.method !== "GET" && !r.path.includes("/statuses/")), [], "nothing written to the branch; the commit status says Ben's folder is paused");
  // Ben's folder is sent again: it moves, once.
  Object.assign(w.mapping("ben-notes"), { state: "connected" });
  delete w.mapping("ben-notes").reason;
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(Object.keys(w.files()).filter((p) => p !== "README.md"), ["docs/ideas.md"]);
  assert.deepEqual(w.item("ideas").paths, { "docs/ideas.md": gitSha("# Ideas\n") });
  assert.deepEqual(stateOf(w, "ideas"), ["synced", undefined, "docs/ideas.md"]);
});

// --- A document someone else filed in a synced folder (ADR 0055, rulings R45–R48) ----------------------------
//
// Ben owns the document, at home in a folder of his outside every synced tree. Dana, who may edit it, adds it to Guides,
// inside Ana's Handbook, which Ana connected; Ana can read and edit only what Guides' people are given.

const { persistDocMembership } = require("../lib/lib/folders.js");
const { fileDocument } = require("../lib/lib/placements.js");
const { trashDocument, trashFolder, restoreFolder, restoreDocument } = require("../lib/lib/trash.js");
const { setAccess, moveDocument } = require("../lib/lib/management.js");
const { manageMapping } = require("../lib/lib/github/mappings.js");

/** What a person's request carries, in Bikeshed's own browser. */
const ctxOf = (w, who) => ({ db: w.db, caller: { uid: `u-${who}`, emailLower: `${who}@example.com`, channel: "web" }, actor: { uid: `u-${who}`, email: `${who}@example.com`, channel: "web" } });

/** Dana, who can edit Guides, and Ben's folder outside every tree (`home`, Ben's by default), holding `id`, which Dana may edit; `extra` lands on its record. */
async function bens(w, id, { title = id[0].toUpperCase() + id.slice(1), text = `# ${title}\n`, extra = {}, home = "bens" } = {}) {
  if (!w.store.has(`folders/${home}`)) w.store.set(`folders/${home}`, folder(home, "Ben's", null, [], "ben"));
  if (!w.store.has("profiles/u-dana")) {
    w.store.set("profiles/u-dana", { name: "Dana R", chosen: true });
    w.store.set("users/u-dana", { uid: "u-dana", email: "dana@example.com" });
    const guides = w.store.get("folders/guides");
    for (const key of ["members", "suggesterMembers", "editorMembers"]) guides[key] = [...guides[key], "dana@example.com"].sort();
    guides.editors = ["dana@example.com"];
  }
  w.publish(id, home, { title, by: "ben", ...md(text) });
  Object.assign(w.doc(id), { editors: ["dana@example.com"], ...extra });
  await w.run(() => persistDocMembership(w.db, w.db.collection("docs").doc(id)));
}

/** File `id` as `who` does from the Move dialog: a folder, with or without `role`, or `removeFrom`. */
const file = (w, id, request, who = "dana") =>
  w.run(() => fileDocument(ctxOf(w, who), { id, ref: w.db.collection("docs").doc(id), data: w.doc(id) }, request));

/** Each listing's time, oldest first by the order given, so which is older never rests on a millisecond. */
async function aged(w, id, folders) {
  const d = w.doc(id);
  d.placements = d.placements.map((p) => ({ ...p, at: Timestamp.fromMillis(1000 + folders.indexOf(p.folderId)) }));
  await w.run(() => persistDocMembership(w.db, w.db.collection("docs").doc(id)));
}

test("a document Dana added with Editor goes to GitHub at Handbook's path, named by its file name", async () => {
  const w = world();
  await bens(w, "travel");
  const filed = await file(w, "travel", { folder: "guides", role: "editor" });
  assert.deepEqual([filed.kind, filed.folder, filed.role], ["placed", "guides", "editor"]);
  assert.equal(w.doc("travel").folderId, "bens", "its home stays where Ben keeps it");
  assert.deepEqual(w.doc("travel").sync, { ...IN("hb"), via: "guides" }, "it syncs from Guides, and says so");
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], "# Travel\n");
  assert.equal(w.doc("travel").fileName, "travel.md", "named once, in Guides");
  assert.deepEqual(w.item("travel").paths, { "docs/Guides/travel.md": gitSha("# Travel\n") });
  assert.equal(w.item("travel").root, "hb");
  assert.deepEqual(stateOf(w, "travel"), ["synced", undefined, "docs/Guides/travel.md"]);
  assert.equal(w.doc("travel").sync.via, "guides", "its status sits beside the marker it came through");
});

test("a document added with \"No one new\" gets no marker and never reaches GitHub", async () => {
  const w = world();
  await bens(w, "travel");
  const filed = await file(w, "travel", { folder: "guides", role: "none" });
  assert.deepEqual([filed.kind, filed.role], ["placed", null]);
  assert.deepEqual(w.doc("travel").placedIn, ["guides"], "listed in Guides");
  assert.equal(Object.hasOwn(w.doc("travel"), "sync"), false, "and no marker: Guides' people were given nothing");
  await w.pass();
  assert.deepEqual(w.files(), { "README.md": README });
  assert.equal(w.item("travel"), undefined);
  assert.equal(w.doc("travel").fileName, undefined, "not even named");
});

test("two qualifying placements: the older one is its sync home, and taking it out moves the copy to the other", async () => {
  const w = world();
  await bens(w, "travel");
  await file(w, "travel", { folder: "guides", role: "editor" });
  // Guides gave Ana editing, so she may give her own folder access too.
  await file(w, "travel", { folder: "hb", role: "viewer" }, "ana");
  assert.deepEqual(w.doc("travel").placedIn.sort(), ["guides", "hb"]);
  // Handbook's listing is the older, though Guides comes first by its id.
  await aged(w, "travel", ["hb", "guides"]);
  assert.deepEqual(w.doc("travel").sync, { ...IN("hb"), via: "hb" });
  await w.pass();
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "docs/travel.md"], "one copy, through the older listing");
  await file(w, "travel", { removeFrom: "hb" }, "ana");
  const s = w.doc("travel").sync;
  assert.deepEqual([s.root, s.conn, s.via, s.state], ["hb", C, "guides", "synced"], "the other listing takes over, and its status stays within the connection");
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "docs/Guides/travel.md"]);
  assert.equal(w.commits()[0].message, "Move docs/travel.md to docs/Guides/travel.md\n\n- docs/Guides/travel.md: moved from docs/travel.md (added to Guides by Dana R)");
  assert.deepEqual(stateOf(w, "travel"), ["synced", undefined, "docs/Guides/travel.md"]);
});

test("the owner moving its home into a synced folder removes the placement's copy and syncs from home", async () => {
  const w = world({ maps: ["hb", "ben"] });
  await bens(w, "travel");
  await file(w, "travel", { folder: "guides", role: "editor" });
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], "# Travel\n");
  // Ben files it at home in his own synced folder: home wins, whatever lists it.
  const moved = await file(w, "travel", { folder: "ben-notes" }, "ben");
  assert.equal(moved.kind, "home");
  assert.deepEqual(w.doc("travel").placedIn, ["guides"], "Dana's listing stays");
  assert.equal(w.doc("travel").sync.via, undefined, "home is its sync home now");
  assert.deepEqual([w.doc("travel").sync.root, w.doc("travel").sync.conn], ["ben-notes", C]);
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "ben/travel.md"], "the copy in Guides is gone, and home's went");
  assert.equal(w.item("travel").root, "ben-notes");
  // And out again, to a folder outside every tree: the listing is its sync home once more.
  await file(w, "travel", { folder: "bens" }, "ben");
  assert.deepEqual([w.doc("travel").sync.root, w.doc("travel").sync.via], ["hb", "guides"]);
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "docs/Guides/travel.md"]);
});

test("a placed document in a public repository that isn't public is held public-repo, and goes once it is public", async () => {
  const w = world();
  Object.assign(w.gh.state.repos[7][0], { visibility: "public", private: false });
  Object.assign(w.store.get(CONN), { visibility: "public", private: false });
  const open = { visibility: "public", reach: [{ folderId: "hb", visibility: "public", expiresAt: null }] };
  Object.assign(w.store.get("folders/hb"), open);
  Object.assign(w.store.get("folders/guides"), { reach: open.reach });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await bens(w, "travel");
  await file(w, "travel", { folder: "guides", role: "editor" });
  await w.pass();
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "docs/plan.md"], "Handbook's own went; Ben's private document did not");
  assert.equal(w.bucket.downloads.some((k) => k.startsWith("docs/travel/")), false, "nothing of it was even read");
  assert.deepEqual(stateOf(w, "travel"), ["held", "public-repo", "docs/Guides/travel.md"]);
  assert.deepEqual(w.mapping("hb").attention.map((a) => [a.docId, a.state, a.reason]), [["travel", "held", "public-repo"]]);
  assert.equal(w.item("travel"), undefined);
  // Ben makes it public: it goes.
  w.doc("travel").visibility = "public";
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], "# Travel\n");
  assert.deepEqual(stateOf(w, "travel"), ["synced", undefined, "docs/Guides/travel.md"]);
  // Private again: what went is taken off GitHub, named by the person who added it, and it waits.
  w.doc("travel").visibility = "private";
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], undefined);
  assert.equal(w.commits()[0].message, "Remove docs/Guides/travel.md\n\n- docs/Guides/travel.md: removed (added to Guides by Dana R)");
  assert.equal(w.item("travel"), undefined, "its record goes with its files");
  assert.deepEqual(stateOf(w, "travel"), ["held", "public-repo", "docs/Guides/travel.md"]);
  // Public through its own home folder is public too.
  Object.assign(w.store.get("folders/bens"), { visibility: "public", reach: [{ folderId: "bens", visibility: "public", expiresAt: null }] });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], "# Travel\n");
});

test("taking it out of Handbook, or removing its grant, removes it from GitHub", async () => {
  const w = world();
  await bens(w, "travel");
  await file(w, "travel", { folder: "guides", role: "editor" });
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], "# Travel\n");
  // Dana keeps it listed, giving nobody anything.
  await file(w, "travel", { folder: "guides", role: "none" });
  assert.equal(Object.hasOwn(w.doc("travel"), "sync"), false);
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], undefined);
  assert.equal(w.item("travel"), undefined);
  assert.equal(Object.hasOwn(w.doc("travel"), "sync"), false, "and nothing written on it outside the tree");
  // Given again, then its grant taken away in Share by its owner.
  await file(w, "travel", { folder: "guides", role: "editor" });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], "# Travel\n");
  await w.run(() => setAccess(ctxOf(w, "ben"), "document", "travel", { remove: ["folder:guides"] }));
  assert.equal(Object.hasOwn(w.doc("travel"), "sync"), false);
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], undefined);
  // Given again, then taken out of Guides altogether.
  await file(w, "travel", { folder: "guides", role: "editor" });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], "# Travel\n");
  await file(w, "travel", { removeFrom: "guides" }, "ana");
  assert.equal(Object.hasOwn(w.doc("travel"), "sync"), false);
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(w.files(), { "README.md": README });
});

test("a placed document whose file name clashes in Handbook is refused, naming the other", async () => {
  const w = world();
  w.publish("plan", "guides", { title: "Plan", ...md("# Ana's plan\n") });
  await w.pass();
  assert.equal(w.doc("plan").fileName, "plan.md");
  // Ben's is named plan.md already, from his own folder: listing it in Guides is never refused, but the later one stays home.
  await bens(w, "bplan", { title: "Plan", text: "# Ben's plan\n", extra: { fileName: "plan.md" } });
  await file(w, "bplan", { folder: "guides", role: "editor" });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/Guides/plan.md"], "# Ana's plan\n");
  assert.deepEqual(stateOf(w, "bplan"), ["refused", "name-clash", "docs/Guides/plan.md"]);
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/Guides/plan.md"]);
  // A document seeded in Guides beside an unnamed listing steers clear of it, and the listing of its.
  await bens(w, "notes", { title: "Notes" });
  await file(w, "notes", { folder: "guides", role: "editor" });
  w.publish("anotes", "guides", { title: "Notes", ...md("# Ana's notes\n") });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.doc("notes").fileName, w.doc("anotes").fileName].sort(), ["notes-2.md", "notes.md"]);
  // Ana's own document renamed to the listed one's name in Guides, or one of hers moving in with it, is refused naming it.
  const { moveDocument, renameFile } = require("../lib/lib/management.js");
  const listed = w.doc("notes").fileName;
  const namesake = (name) => `There's already a document named “${name}” there. Inside a folder synced with GitHub, two documents can't share a name, with or without their extensions, in any letter case.`;
  await assert.rejects(w.run(() => renameFile(ctxOf(w, "ana"), "anotes", listed, { typed: true })), { message: namesake(listed) });
  w.publish("travel", "hb", { title: "Travel", ...md("# Travel\n") });
  w.doc("travel").fileName = listed;
  await assert.rejects(w.run(() => moveDocument(ctxOf(w, "ana"), "travel", "guides")), { message: namesake(listed) });
  assert.equal(w.doc("travel").folderId, "hb");
  // And the listed one renamed to a name only Guides holds is refused there, though its home holds nothing of the name.
  const anas = w.doc("anotes").fileName;
  assert.ok(![...w.store].some(([p, d]) => p.startsWith("docs/") && d.folderId === "bens" && d.fileName === anas), "Ben's folder has no such name");
  const asDana = () => w.run(() => renameFile(ctxOf(w, "dana"), "notes", anas, { typed: true }));
  // Dana edits Guides, so they are a member of what is at home there, as publishing into it makes them; `publish` here names its owner alone.
  w.doc("anotes").members = w.store.get("folders/guides").members;
  await assert.rejects(asDana(), { message: namesake(anas) });
  // To an editor of the listed document who can't open the other, it is taken, and by what is not said.
  w.doc("anotes").members = ["ana@example.com"];
  await assert.rejects(asDana(), { message: "Something you can't open already has that name there. Names inside a folder synced with GitHub can't match, with or without an extension, in any letter case." });
  assert.equal(w.doc("notes").fileName, listed);
});

test("commits about a placed document name only the person who added it, removals included", async () => {
  const w = world();
  await bens(w, "travel");
  await file(w, "travel", { folder: "guides", role: "editor" });
  await w.pass();
  assert.equal(w.commits()[0].message, "Add docs/Guides/travel.md\n\n- docs/Guides/travel.md: added (added to Guides by Dana R)");
  w.publish("travel", "bens", { by: "ben", ...md("# Travel, second\n") });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.commits()[0].message, "Update docs/Guides/travel.md\n\n- docs/Guides/travel.md: updated (added to Guides by Dana R)");
  await w.run(() => trashDocument(ctxOf(w, "ben"), "travel"));
  assert.equal(w.doc("travel").sync.via, "guides", "in the Trash, it is still listed there");
  w.clock += MIN;
  await w.pass();
  assert.equal(w.commits()[0].message, "Remove docs/Guides/travel.md\n\n- docs/Guides/travel.md: removed (added to Guides by Dana R)");
  for (const c of w.commits()) assert.ok(!c.message.includes("Ben S"), c.message);
});

test("a document at home in a synced tree goes from there alone, even when a stale marker names a listing in another", async () => {
  const w = world({ maps: ["hb", "ben"] });
  await bens(w, "travel");
  await file(w, "travel", { folder: "guides", role: "editor" });
  await file(w, "travel", { folder: "ben-notes" }, "ben");
  // A marker as it stood before the move, as a write around membership could leave it.
  Object.assign(w.doc("travel").sync, { root: "hb", via: "guides" });
  await w.pass();
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "ben/travel.md"], "one copy, from home");
  assert.equal(w.item("travel").root, "ben-notes");
});

// --- A sync home that moves asks for a pass where it was and where it is (ruling R54) ------------------------------

/** Kicks written since `seen`, as connection, source, document and type. */
const kicksSince = (w, seen) => [...w.store.entries()].filter(([p]) => p.startsWith("githubKicks/") && !seen.has(p)).map(([, k]) => [k.conn, k.source, k.ref, k.type]);
const kickPaths = (w) => new Set([...w.store.keys()].filter((p) => p.startsWith("githubKicks/")));

test("removing a placement's grant in Share kicks the connection it synced with, and the next pass removes the copy", async () => {
  const w = world();
  await bens(w, "travel");
  await file(w, "travel", { folder: "guides", role: "editor" });
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], "# Travel\n");
  const seen = kickPaths(w);
  // Share writes access.changed, which no trigger turns into a kick, and afterwards the document names no connection at all.
  await w.run(() => setAccess(ctxOf(w, "ben"), "document", "travel", { remove: ["folder:guides"] }));
  assert.equal(Object.hasOwn(w.doc("travel"), "sync"), false);
  assert.deepEqual(kicksSince(w, seen), [[C, "doc", "travel", "sync.home"]], "the connection it synced with is asked, by the write that changed it");
  w.handled = seen;
  w.clock += MIN;
  await w.drain();
  assert.equal(w.files()["docs/Guides/travel.md"], undefined, "and that pass takes its copy off GitHub");
  assert.equal(w.item("travel"), undefined);
});

// --- Fix round 1: rulings R55–R58 ----------------------------------------------------------------------------------

/** The repository turns public, and so do Handbook and Guides; `alsoHome` makes Ben's own folder public too. */
function publicRepo(w, { alsoHome = false } = {}) {
  Object.assign(w.gh.state.repos[7][0], { visibility: "public", private: false });
  Object.assign(w.store.get(CONN), { visibility: "public", private: false });
  const open = [{ folderId: "hb", visibility: "public", expiresAt: null }];
  Object.assign(w.store.get("folders/hb"), { visibility: "public", reach: open });
  Object.assign(w.store.get("folders/guides"), { reach: open });
  if (alsoHome) Object.assign(w.store.get("folders/bens"), { visibility: "public", reach: [{ folderId: "bens", visibility: "public", expiresAt: null }] });
}

/** Every commit the fake GitHub holds, on a branch or not, in no order a test may lean on. */
const allCommits = (w) => Object.entries(w.gh.state.commits).filter(([k]) => k.startsWith("101:")).map(([k, c]) => ({ sha: k.slice(4), ...c }));

/** Whether commit `c`'s tree holds `text` at `path`. */
const carries = (w, c, path, text) => {
  const at = w.gh.state.trees[`101:${c.tree}`].tree.find((e) => e.path === path);
  return !!at && Buffer.from(w.gh.state.blobs[`101:${at.sha}`], "base64").toString("utf8") === text;
};

/**
 * The ways a document Dana filed in a public repository's synced folder stops being one it may hold, each made while a pass is
 * sending: its own level, its date, or its home folder's reach (rulings R47, R55).
 */
const STOPS_BEING_PUBLIC = [
  ["made private", (w) => { w.doc("travel").visibility = "private"; }],
  ["past its date", (w) => { w.doc("travel").expiresAt = Timestamp.fromMillis(w.clock - 1000); }],
  ["its home folder made private", (w) => { Object.assign(w.store.get("folders/bens"), { visibility: "private", reach: [] }); }],
];
for (const [what, stop] of STOPS_BEING_PUBLIC) {
  for (const [when, route] of [["before the commit is made", "/git/trees"], ["before the branch moves", "/git/commits"]]) {
    test(`a filed document ${what} while its new version is sent, ${when}, is never committed to a public repository, and the loop starts again`, async () => {
      const w = world();
      await bens(w, "travel", { extra: { visibility: what === "its home folder made private" ? "private" : "public" } });
      publicRepo(w, { alsoHome: what === "its home folder made private" });
      await file(w, "travel", { folder: "guides", role: "editor" });
      await w.pass();
      assert.equal(w.files()["docs/Guides/travel.md"], "# Travel\n", "public, it went");
      w.publish("travel", "bens", { by: "ben", ...md("# Travel, second\n") });
      let stopped = false;
      w.tap({ before: (req, path) => { if (!stopped && req.method === "POST" && path.endsWith(route)) { stopped = true; stop(w); } } });
      w.clock += MIN;
      await w.pass();
      assert.equal(stopped, true);
      // Before the commit is made, none is made at all, so every commit GitHub holds is judged, in no order and stopping at none:
      // GitHub serves a commit by its SHA even when no branch names it. Once it is made, the branch is what must not carry it.
      const made = route === "/git/trees" ? allCommits(w) : w.commits();
      for (const c of made) assert.ok(!carries(w, c, "docs/Guides/travel.md", "# Travel, second\n"), `${c.sha}: no commit carries its new version`);
      assert.equal(w.files()["docs/Guides/travel.md"], undefined, "and what went is taken off");
      assert.deepEqual(stateOf(w, "travel").slice(0, 2), ["held", "public-repo"]);
    });
  }
}

// --- A document at home in a public tree is read again too (ruling R92) --------------------------------------------

/** A pass whose waits take their time, so one that starts its loop over without end reaches its deadline and says so. */
const timedPass = (w) => w.pass({ sleep: async (ms) => { w.slept.push(ms); w.clock += ms; } });

/** The repository and the connection's record of it as `visibility`, Handbook and Guides public; Plain stays Ana's alone. */
function openRepo(w, visibility) {
  publicRepo(w);
  if (visibility === "internal") {
    Object.assign(w.gh.state.repos[7][0], { visibility: "internal", private: true });
    Object.assign(w.store.get(CONN), { visibility: "internal", private: true });
  }
}

/**
 * Plan, at home in Guides and private itself, went to a repository made `visibility` as Guides is public. Its second version is
 * then sent, and Ana moves it into Plain, outside every synced tree, just before GitHub is asked `route`: after the loop listed
 * it at home, before the commit is made (`/git/trees`) or before the branch moves (`/git/commits`).
 */
async function movedAway(visibility, route) {
  const w = world();
  openRepo(w, visibility);
  w.publish("plan", "guides", { title: "Plan", ...md("# Plan\n") });
  await timedPass(w);
  assert.equal(w.files()["docs/Guides/plan.md"], "# Plan\n", "at home in a public folder, it went");
  w.publish("plan", "guides", md("# Plan, second\n"));
  let moved = false;
  w.tap({ before: async (req, path) => { if (!moved && req.method === "POST" && path.endsWith(route)) { moved = true; await moveDocument(ctxOf(w, "ana"), "plan", "plain"); } } });
  w.clock += MIN;
  const ran = await timedPass(w);
  assert.equal(moved, true);
  assert.equal(w.doc("plan").folderId, "plain", "moved");
  return { w, ran };
}

for (const [visibility, a] of [["public", "a public"], ["internal", "an internal"]]) {
  test(`a document moved into a private folder after the listing is not committed to ${a} repository`, async () => {
    for (const route of ["/git/trees", "/git/commits"]) {
      const { w, ran } = await movedAway(visibility, route);
      // As for a filed document: before the commit is made, no commit GitHub holds may carry it; after, the branch may not.
      const made = route === "/git/trees" ? allCommits(w) : w.commits();
      for (const c of made) assert.ok(!carries(w, c, "docs/Guides/plan.md", "# Plan, second\n"), `${route}, ${c.sha}: no commit carries its new version`);
      assert.deepEqual(ran, { outcome: "done", loops: 2 }, `${route}: the loop started again once, and the next sent what is left`);
      assert.equal(w.files()["docs/Guides/plan.md"], undefined, `${route}: and what went left from where it was`);
      assert.equal(w.item("plan"), undefined, route);
    }
  });
}

test("a document moved into a private folder after the listing is not committed, however many documents the commit carries", async () => {
  const w = world();
  openRepo(w, "public");
  // A hundred go before it, so it is read again in a later read than theirs.
  const others = Array.from({ length: 100 }, (_, i) => `a${String(i).padStart(3, "0")}`);
  for (const id of others) w.publish(id, "guides", { title: id, ...md(`# ${id}\n`) });
  w.publish("plan", "guides", { title: "Plan", ...md("# Plan\n") });
  let moved = false;
  w.tap({ before: async (req, path) => { if (!moved && req.method === "POST" && path.endsWith("/git/trees")) { moved = true; await moveDocument(ctxOf(w, "ana"), "plan", "plain"); } } });
  await timedPass(w);
  assert.equal(moved, true);
  for (const c of allCommits(w)) assert.ok(!carries(w, c, "docs/Guides/plan.md", "# Plan\n"), `${c.sha}: no commit carries it`);
  assert.equal(Object.keys(w.files()).filter((p) => p.startsWith("docs/Guides/")).length, 100, "and the rest went");
});

test("a document left where it was still goes", async () => {
  for (const visibility of ["public", "internal"]) {
    const w = world();
    openRepo(w, visibility);
    w.publish("plan", "guides", { title: "Plan", ...md("# Plan\n") });
    w.publish("welcome", "hb", { title: "Welcome", ...md("# Welcome\n") });
    assert.deepEqual(await timedPass(w), { outcome: "done", loops: 1 }, visibility);
    w.publish("plan", "guides", md("# Plan, second\n"));
    w.publish("welcome", "hb", md("# Welcome, second\n"));
    w.clock += MIN;
    assert.deepEqual(await timedPass(w), { outcome: "done", loops: 1 }, `${visibility}: read again, nothing started over`);
    assert.equal(w.files()["docs/Guides/plan.md"], "# Plan, second\n", visibility);
    assert.equal(w.files()["docs/welcome.md"], "# Welcome, second\n", visibility);
  }
});

test("a document at home past its date still goes to a public repository, as the loop chose it, and starts nothing over", async () => {
  const w = world();
  openRepo(w, "public");
  w.publish("plan", "guides", { title: "Plan", ...md("# Plan\n") });
  await timedPass(w);
  w.publish("plan", "guides", md("# Plan, second\n"));
  w.doc("plan").expiresAt = Timestamp.fromMillis(w.clock - 1000);
  w.clock += MIN;
  assert.deepEqual(await timedPass(w), { outcome: "done", loops: 1 });
  assert.equal(w.files()["docs/Guides/plan.md"], "# Plan, second\n");
});

// --- The folders are the last thing read before a public commit (ruling 4b-R51) -----------------------------------------

test("a mapping's folder made private while the documents a commit carries are read again gets no commit in a public repository", async () => {
  const w = world();
  openRepo(w, "public");
  w.publish("plan", "guides", { title: "Plan", ...md("# Plan\n") });
  await timedPass(w);
  assert.equal(w.files()["docs/Guides/plan.md"], "# Plan\n", "public, it went");
  w.publish("plan", "guides", md("# Plan, second\n"));
  // Handbook made private as the documents are read again, once the tree is written: the reads after it must still see it.
  const getAll = w.db.getAll.bind(w.db);
  let made = false;
  w.db.getAll = async (...refs) => {
    if (!made && w.asked("POST", "/git/trees").length > 0 && refs.some((r) => r.path === "docs/plan")) {
      made = true;
      Object.assign(w.store.get("folders/hb"), { visibility: "private", reach: [] });
    }
    return getAll(...refs);
  };
  w.clock += MIN;
  await timedPass(w);
  assert.equal(made, true);
  // No commit is made at all, so every commit GitHub holds is judged: GitHub serves one by its SHA even when no branch names it.
  for (const c of allCommits(w)) assert.ok(!carries(w, c, "docs/Guides/plan.md", "# Plan, second\n"), `${c.sha}: no commit carries its new version`);
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason], ["paused", "visibility"]);
});

test("before a public commit, every folder that decides is read in one read after the documents, and nothing is read after it", async () => {
  const w = world();
  openRepo(w, "public");
  w.publish("plan", "guides", { title: "Plan", ...md("# Plan\n") });
  w.publish("welcome", "hb", { title: "Welcome", ...md("# Welcome\n") });
  // Private itself, Plan is public by its home folder's reach, so its home folder decides.
  w.doc("plan").visibility = "private";
  await timedPass(w);
  w.publish("plan", "guides", md("# Plan, second\n"));
  w.publish("welcome", "hb", md("# Welcome, second\n"));
  // Every read of a document or folder, and the commit's POST, in the order they happen.
  const log = [];
  const getAll = w.db.getAll.bind(w.db);
  w.db.getAll = async (...refs) => {
    log.push(["getAll", refs.map((r) => r.path)]);
    return getAll(...refs);
  };
  const collection = w.db.collection.bind(w.db);
  w.db.collection = (name) => {
    const c = collection(name);
    if (name !== "folders") return c;
    return {
      ...c,
      doc: (id) => {
        const r = c.doc(id);
        const get = r.get.bind(r);
        return Object.assign(r, { get: async (...a) => (log.push(["get", [r.path]]), get(...a)) });
      },
    };
  };
  w.tap({ before: (req, path) => { if (req.method === "POST" && path.endsWith("/git/commits")) log.push(["commit", []]); } });
  w.clock += MIN;
  await timedPass(w);
  assert.equal(w.files()["docs/Guides/plan.md"], "# Plan, second\n", "it went");
  const commit = log.findIndex(([k]) => k === "commit");
  assert.ok(commit > 0, "a commit was made");
  const docsRead = log.findLastIndex(([k, paths], i) => i < commit && k === "getAll" && paths.includes("docs/plan"));
  assert.ok(docsRead >= 0, "the documents were read again before it");
  assert.deepEqual(log.slice(docsRead + 1, commit), [["getAll", ["folders/guides", "folders/hb"]]], "one read of the roots with the home folders that decide, and nothing after it");
});

/**
 * The filing preview's answer, held against what the send then does with the same world: Dana's dry run of filing Ben's
 * document in Guides says `github.withheld`, and the filing made and a pass run hold it `public-repo` exactly when it said so.
 * One rule decides both on the server, so the browser draws no rule of its own (SPEC §27 "What people see").
 */
const WITHHOLDING = [
  // [what, the repository's visibility, Ben's document's own level, Ben's folder public, withheld]
  ["a private repository, a private document", "private", "private", false, false],
  ["a public repository, a private document", "public", "private", false, true],
  ["a public repository, a document public itself", "public", "public", false, false],
  ["a public repository, a private document whose home folder is public", "public", "private", true, false],
  ["an internal repository, a private document", "internal", "private", false, true],
  ["an internal repository, a document public itself", "internal", "public", false, false],
  ["an internal repository, a private document whose home folder is public", "internal", "private", true, false],
];
for (const [what, repo, level, homePublic, withheld] of WITHHOLDING) {
  test(`a filing's dry run says whether its repository withholds the document, as the send then does: ${what}`, async () => {
    const w = world();
    await bens(w, "travel");
    if (repo !== "private") {
      Object.assign(w.gh.state.repos[7][0], { visibility: repo, private: repo !== "public" });
      Object.assign(w.store.get(CONN), { visibility: repo, private: repo !== "public" });
      // A repository more people can read than the folder pauses it: Handbook is public, as it has to be.
      const open = [{ folderId: "hb", visibility: "public", expiresAt: null }];
      Object.assign(w.store.get("folders/hb"), { visibility: "public", reach: open });
      Object.assign(w.store.get("folders/guides"), { reach: open });
    }
    if (homePublic) Object.assign(w.store.get("folders/bens"), { visibility: "public", reach: [{ folderId: "bens", visibility: "public", expiresAt: null }] });
    w.doc("travel").visibility = level;
    const dry = await file(w, "travel", { folder: "guides", role: "editor", dryRun: true });
    assert.deepEqual([dry.dryRun, dry.github], [true, { withheld }], "the preview's answer");
    assert.equal(w.doc("travel").placedIn, undefined, "a dry run files nothing");
    await file(w, "travel", { folder: "guides", role: "editor" });
    await w.pass();
    const [state, reason] = stateOf(w, "travel");
    assert.deepEqual([state, reason, w.files()["docs/Guides/travel.md"]], withheld ? ["held", "public-repo", undefined] : ["synced", undefined, "# Travel\n"], "what the send did");
  });
}

test("a filing's dry run says an older listing that gives access stays the sync home, held or not, and the send then sends nothing through the new one", async () => {
  const w = world();
  await bens(w, "travel");
  // A file Bikeshed never put there stands at Guides' path: Dana's listing, the older, is held taken-on-github. Named already, it
  // holds its name in Guides, so GitHub's file waits for it rather than coming in (lib/github/arrive.ts).
  w.doc("travel").fileName = "travel.md";
  w.push({ "docs/Guides/travel.md": "# Somebody else's travel\n" });
  await file(w, "travel", { folder: "guides", role: "editor" });
  await w.pass();
  // Never sent, GitHub's file at exactly its path: a pull request carries it (lib/github/pulls.ts).
  assert.deepEqual(stateOf(w, "travel").slice(0, 2), ["conflict", "taken-on-github"]);
  // Guides gave Ana editing, so she may give her own folder access too; Guides' listing stays the older (ruling R45).
  const dry = await file(w, "travel", { folder: "hb", role: "viewer", dryRun: true }, "ana");
  assert.deepEqual(dry.github, { through: "guides" }, "the preview's answer: it syncs through Guides, not Handbook");
  await file(w, "travel", { folder: "hb", role: "viewer" }, "ana");
  assert.equal(w.doc("travel").sync.via, "guides", "the write agrees: Guides is still where it syncs from");
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/travel.md"], undefined, "nothing went through Handbook's listing");
  assert.deepEqual(stateOf(w, "travel").slice(0, 2), ["conflict", "taken-on-github"]);
});

test("a filing's dry run says a home in a synced tree comes first, held or not, and the send then sends nothing through the listing", async () => {
  const w = world({ maps: ["hb", "ben"] });
  await bens(w, "travel", { home: "ben-notes" });
  assert.equal(w.doc("travel").sync.root, "ben-notes");
  // Named already, so GitHub's file of its name waits for it rather than coming in (lib/github/arrive.ts).
  w.doc("travel").fileName = "travel.md";
  w.push({ "ben/travel.md": "# Somebody else's travel\n" });
  await w.pass();
  assert.deepEqual(stateOf(w, "travel").slice(0, 2), ["conflict", "taken-on-github"]);
  const dry = await file(w, "travel", { folder: "guides", role: "editor", dryRun: true });
  assert.deepEqual(dry.github, { through: "ben-notes" }, "the preview's answer: it syncs through its home");
  await file(w, "travel", { folder: "guides", role: "editor" });
  assert.equal(w.doc("travel").sync.via, undefined, "the write agrees: home comes first");
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], undefined, "nothing went through Dana's listing");
});

/** Every channel a request can come through: the browser's, and the four an agent or a script uses (lib/auth.ts). */
const CHANNELS = ["web", "mcp", "cli", "api", "app"];

/**
 * A dry run as `who` through `channel`, counting the collections it reads. The channel is set on the caller and the actor
 * both, so a gate on either sees it, and a test can't pass on `ctxOf`'s default `web`.
 */
async function dryRunAs(w, channel, folderId, who = "dana") {
  const read = [];
  const db = w.db;
  const seen = new Proxy(db, {
    get(t, p) {
      if (p === "collection") return (name) => { read.push(name); return t.collection(name); };
      const v = Reflect.get(t, p);
      return typeof v === "function" ? v.bind(t) : v;
    },
  });
  const ctx = ctxOf(w, who);
  const answer = await w.run(() => fileDocument({ db: seen, caller: { ...ctx.caller, channel }, actor: { ...ctx.actor, channel } }, { id: "travel", ref: db.collection("docs").doc("travel"), data: w.doc("travel") }, { folder: folderId, role: "editor", dryRun: true }));
  return { answer, read };
}

// The answer is the browser's, on every channel (decided in stage 6b, reversing ruling R82): an agent tells its person who
// gains access before anyone does, a repository's readers among them.
for (const channel of CHANNELS) {
  test(`a filing's dry run into a synced folder says what the browser is told, through ${channel}`, async () => {
    const w = world();
    await bens(w, "travel");
    const browser = await dryRunAs(w, "web", "guides");
    // The browser's own answer, pinned, so two answers that both say nothing can't agree.
    assert.deepEqual(browser.answer.github, { withheld: false });
    const { answer, read } = await dryRunAs(w, channel, "guides");
    assert.equal(answer.dryRun, true);
    assert.deepEqual(answer.github, browser.answer.github, "the browser's answer, word for word");
    assert.deepEqual(read, browser.read, "the same reads as the browser's, the connection among them");
    assert.equal(read.includes("githubConnections"), true);
  });

  test(`a filing's dry run while the flag is off reads as paused, and still says what the send would decide, through ${channel}`, async () => {
    const w = world();
    await bens(w, "travel");
    process.env.BIKESHED_GITHUB_SYNC = "off";
    // Nothing goes while it is off, and once it is on again it does: a tree connected before keeps saying where it stands.
    const open = await dryRunAs(w, "web", "guides");
    assert.deepEqual(open.answer.github, { withheld: false, paused: true });
    assert.deepEqual((await dryRunAs(w, channel, "guides")).answer.github, open.answer.github);
    // What the flag doesn't change is said as ever: a public repository still withholds a private document.
    Object.assign(w.store.get(CONN), { visibility: "public", private: false });
    const held = await dryRunAs(w, "web", "guides");
    assert.deepEqual(held.answer.github, { withheld: true, paused: true });
    assert.deepEqual((await dryRunAs(w, channel, "guides")).answer.github, held.answer.github);
  });

  test(`a filing's dry run outside every synced tree says nothing of GitHub and reads no connection, through ${channel}`, async () => {
    const w = world();
    await bens(w, "travel");
    w.store.set("folders/danas", folder("danas", "Dana's", null, [], "dana"));
    const { answer: dry, read } = await dryRunAs(w, channel, "danas");
    assert.equal(dry.dryRun, true);
    assert.equal("github" in dry, false, "no answer about GitHub for a folder in no tree");
    assert.equal(read.includes("githubConnections"), false, "no connection read");
    // Nor for a filing that is no dry run, into a synced folder: only the preview asks.
    const made = await w.run(() => fileDocument({ db: w.db, caller: { ...ctxOf(w, "dana").caller, channel }, actor: { ...ctxOf(w, "dana").actor, channel } }, { id: "travel", ref: w.db.collection("docs").doc("travel"), data: w.doc("travel") }, { folder: "guides", role: "editor" }));
    assert.equal("github" in made, false);
  });
}

// --- An owner's own document: its home moves (decision 6 extended) ------------------------------------------------

/** Ana's own document `memo`, in `from`: a folder of hers outside every tree by default, or one in Handbook; private. */
function anasOwn(w, from = "anas") {
  w.store.set("folders/anas", folder("anas", "Ana's", null, [], "ana"));
  w.publish("memo", from, { title: "Memo", ...md("# Memo\n") });
}

/** Ana moves `memo` home to `folderId`, or asks what it would do, through `channel`: the answer, and each collection read and how often. */
async function anaMoves(w, folderId, { dryRun = false, channel = "web" } = {}) {
  const read = [];
  const seen = new Proxy(w.db, {
    get(t, p) {
      if (p === "collection") return (name) => { read.push(name); return t.collection(name); };
      const v = Reflect.get(t, p);
      return typeof v === "function" ? v.bind(t) : v;
    },
  });
  const ctx = ctxOf(w, "ana");
  const answer = await w.run(() => fileDocument({ db: seen, caller: { ...ctx.caller, channel }, actor: { ...ctx.actor, channel } }, { id: "memo", ref: w.db.collection("docs").doc("memo"), data: w.doc("memo") }, { folder: folderId, dryRun }));
  return { answer, read };
}

for (const channel of CHANNELS) {
  test(`an owner's dry run into a synced folder says their document goes to GitHub, and paused while the flag is off, through ${channel}`, async () => {
    const w = world();
    anasOwn(w);
    const { answer, read } = await anaMoves(w, "guides", { dryRun: true, channel });
    assert.deepEqual([answer.kind, answer.folder, answer.dryRun, answer.github], ["home", "guides", true, { withheld: false }]);
    assert.ok(!JSON.stringify(answer).includes("acme"), "the repository isn't named");
    assert.equal(read.filter((c) => c === "githubConnections").length, 1, "one read, the connection's");
    assert.equal(w.doc("memo").folderId, "anas", "a dry run moves nothing");
    process.env.BIKESHED_GITHUB_SYNC = "off";
    assert.deepEqual((await anaMoves(w, "guides", { dryRun: true, channel })).answer.github, { withheld: false, paused: true });
  });
}

test("an owner's dry run never says withheld of a private document going home into a public repository's folder, and the send then sends it", async () => {
  const w = world();
  anasOwn(w);
  publicRepo(w);
  assert.equal(w.doc("memo").visibility ?? "private", "private");
  assert.deepEqual((await anaMoves(w, "guides", { dryRun: true })).answer.github, { withheld: false });
  const { answer } = await anaMoves(w, "guides");
  assert.equal("github" in answer, false, "only the preview says it");
  await w.pass();
  assert.deepEqual(stateOf(w, "memo"), ["synced", undefined, "docs/Guides/memo.md"]);
  assert.equal(w.files()["docs/Guides/memo.md"], "# Memo\n", "at home there, it goes with its folder: the send withholds only a listing's");
});

test("an owner's dry run within one synced tree says it goes to GitHub, where the send then moves its file", async () => {
  const w = world();
  anasOwn(w, "hb");
  await w.pass();
  assert.equal(w.files()["docs/memo.md"], "# Memo\n");
  assert.deepEqual((await anaMoves(w, "guides", { dryRun: true })).answer.github, { withheld: false });
  await anaMoves(w, "guides");
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.files()["docs/memo.md"], w.files()["docs/Guides/memo.md"]], [undefined, "# Memo\n"]);
});

test("an owner's dry run out of a synced tree, to another folder or the root, says nothing of GitHub and reads no connection, and the send then takes its file off", async () => {
  for (const to of ["anas", null]) {
    const w = world();
    anasOwn(w, "guides");
    await w.pass();
    assert.equal(w.files()["docs/Guides/memo.md"], "# Memo\n");
    const { answer, read } = await anaMoves(w, to, { dryRun: true });
    assert.equal("github" in answer, false, String(to));
    assert.equal(read.includes("githubConnections"), false, "no connection read");
    await anaMoves(w, to);
    w.clock += MIN;
    await w.pass();
    assert.equal(w.files()["docs/Guides/memo.md"], undefined, String(to));
  }
});

test("an owner's dry run between folders in no tree reads exactly what it read before agents were told of GitHub", async () => {
  const w = world();
  anasOwn(w);
  w.store.set("folders/desk", folder("desk", "Desk", null, [], "ana"));
  const { answer, read } = await anaMoves(w, "desk", { dryRun: true });
  assert.deepEqual(answer, { kind: "home", folder: "desk", role: null, gains: [], loses: [], dryRun: true });
  // Pinned at 2943dc65, before an owner's dry run said anything of GitHub: the target, and the two its membership is worked out from.
  assert.deepEqual(read, ["folders", "folders", "folders"]);
});

test("an owner's dry run never names the listing their document syncs through now: its home comes first, and the send moves it there", async () => {
  const w = world();
  // Ana's own, kept outside every tree, and listed by Dana in Guides with access: it syncs through Dana's listing.
  await bens(w, "travel");
  anasOwn(w);
  Object.assign(w.doc("memo"), { editors: ["dana@example.com"] });
  await w.run(() => persistDocMembership(w.db, w.db.collection("docs").doc("memo")));
  await file(w, "memo", { folder: "guides", role: "editor" });
  await w.pass();
  assert.equal(w.doc("memo").sync.via, "guides");
  assert.equal(w.files()["docs/Guides/memo.md"], "# Memo\n");
  assert.deepEqual((await anaMoves(w, "hb", { dryRun: true })).answer.github, { withheld: false });
  await anaMoves(w, "hb");
  assert.equal(w.doc("memo").sync.via, undefined, "the write agrees");
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.files()["docs/Guides/memo.md"], w.files()["docs/memo.md"]], [undefined, "# Memo\n"]);
});

/** A mapping Disconnect was asked of, whose tree keeps its markers until a pass has walked it. */
const disconnecting = (w, root) => Object.assign(w.mapping(root), { state: "removing" });

test("an owner's dry run into a folder whose sync is being disconnected says nothing of GitHub, where nothing goes, and into a paused one still says it goes, as it does once resumed", async () => {
  const w = world();
  anasOwn(w);
  disconnecting(w, "hb");
  assert.ok(w.store.get("folders/guides").sync, "its marker isn't cleared yet");
  assert.equal("github" in (await anaMoves(w, "guides", { dryRun: true })).answer, false);
  await anaMoves(w, "guides");
  await w.pass();
  assert.equal(w.files()["docs/Guides/memo.md"], undefined, "and it never goes");

  const p = world();
  anasOwn(p);
  Object.assign(p.mapping("hb"), { state: "paused", reason: "by-owner" });
  assert.deepEqual((await anaMoves(p, "guides", { dryRun: true })).answer.github, { withheld: false });
  await anaMoves(p, "guides");
  await p.pass();
  assert.equal(p.files()["docs/Guides/memo.md"], undefined, "it waits while the folder is paused");
  Object.assign(p.mapping("hb"), { state: "connected" });
  delete p.mapping("hb").reason;
  p.clock += MIN;
  await p.pass();
  assert.equal(p.files()["docs/Guides/memo.md"], "# Memo\n", "and goes once it is resumed");
});

test("a filing's dry run into a folder whose sync is being disconnected says nothing of GitHub, where nothing goes", async () => {
  const w = world();
  await bens(w, "travel");
  disconnecting(w, "hb");
  assert.equal("github" in (await file(w, "travel", { folder: "guides", role: "editor", dryRun: true })), false);
  await file(w, "travel", { folder: "guides", role: "editor" });
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], undefined, "and it never goes");
});

test("a filing's dry run never names a folder being disconnected as where the document syncs through: it says what this folder's repository does, and the send then sends it from here", async () => {
  const w = world({ maps: ["hb", "ben"] });
  await bens(w, "travel", { home: "ben-notes" });
  await w.pass();
  assert.equal(w.files()["ben/travel.md"], "# Travel\n");
  disconnecting(w, "ben-notes");
  assert.deepEqual((await file(w, "travel", { folder: "guides", role: "editor", dryRun: true })).github, { withheld: false });
  await file(w, "travel", { folder: "guides", role: "editor" });
  for (let i = 0; i < 3; i++) {
    w.clock += MIN;
    await w.pass();
  }
  assert.equal(w.doc("travel").sync.via, "guides", "its home's marker gone, it syncs through Dana's listing");
  assert.equal(w.files()["docs/Guides/travel.md"], "# Travel\n");
  // Both going: nothing is said of either.
  const both = world({ maps: ["hb", "ben"] });
  await bens(both, "travel", { home: "ben-notes" });
  disconnecting(both, "ben-notes");
  disconnecting(both, "hb");
  assert.equal("github" in (await file(both, "travel", { folder: "guides", role: "editor", dryRun: true })), false);
});

test("an owner's dry run into a synced folder whose connection is gone says nothing of GitHub", async () => {
  const w = world();
  anasOwn(w);
  w.store.delete(CONN);
  assert.equal("github" in (await anaMoves(w, "guides", { dryRun: true })).answer, false);
});

test("an expired document is never previewed into a synced folder: its filing is refused like every write", async () => {
  const w = world();
  await bens(w, "travel");
  w.doc("travel").expiresAt = Timestamp.fromMillis(Date.now() - MIN);
  await assert.rejects(file(w, "travel", { folder: "guides", role: "editor", dryRun: true }), (e) => e.status === 409);
});

test("an expired placed document whose home folder is public is held public-repo, and is removed if it was on GitHub", async () => {
  const w = world();
  await bens(w, "travel");
  publicRepo(w, { alsoHome: true });
  await file(w, "travel", { folder: "guides", role: "editor" });
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], "# Travel\n", "public through its home folder, it went");
  // Its date passes: whatever its home folder's reach, it is public no more (ruling R55).
  w.doc("travel").expiresAt = Timestamp.fromMillis(w.clock + 30_000);
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], undefined);
  assert.equal(w.item("travel"), undefined);
  assert.deepEqual(stateOf(w, "travel"), ["held", "public-repo", "docs/Guides/travel.md"]);
});

test("a document turned private while GitHub's change to it waits for access leaves the public repository, and says public-repo", async () => {
  const w = world();
  await bens(w, "travel", { extra: { visibility: "public" } });
  publicRepo(w);
  // A Viewer listing: Ana, who connected Handbook, may read it and not edit it.
  await file(w, "travel", { folder: "guides", role: "viewer" });
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], "# Travel\n");
  w.push({ "docs/Guides/travel.md": "# Travel, edited on GitHub\n" });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "travel").slice(0, 2), ["held", "no-access"], "GitHub's change waits for edit access");
  // Ben makes it private: it may not be in a public repository, whatever waits (ruling R56).
  w.doc("travel").visibility = "private";
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], undefined, "it left the public repository");
  assert.ok(w.commits().some((c) => w.files(c.tree)["docs/Guides/travel.md"] === "# Travel, edited on GitHub\n"), "GitHub's change stays in its history");
  assert.deepEqual(stateOf(w, "travel").slice(0, 2), ["held", "public-repo"]);
  assert.equal(w.item("travel"), undefined);
});

test("a document turned private while changed on both sides leaves the public repository, and says public-repo", async () => {
  const w = world();
  await bens(w, "travel", { extra: { visibility: "public" } });
  publicRepo(w);
  await file(w, "travel", { folder: "guides", role: "editor" });
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], "# Travel\n");
  // Both sides change it, so neither is taken: a pull request carries Bikeshed's copy, until somebody decides.
  w.push({ "docs/Guides/travel.md": "# Travel, edited on GitHub\n" });
  w.publish("travel", "bens", { by: "ben", ...md("# Travel, second\n") });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "travel").slice(0, 2), ["conflict", "changed-on-github"]);
  w.doc("travel").visibility = "private";
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], undefined);
  assert.deepEqual(stateOf(w, "travel").slice(0, 2), ["held", "public-repo"]);
  // It no longer syncs: its pull request is closed, saying so, and its branch, still Bikeshed's own, deleted (call 7).
  const [pr, ...more] = w.gh.state.pulls[101];
  assert.deepEqual([more.length, pr.state, pr.merged, pr.comments], [0, "closed", false, ["Bikeshed closed this: `travel.md` no longer syncs with `main`."]]);
  assert.equal(w.gh.state.branches[101]["bikeshed/travel"], undefined);
  assert.equal(w.item("travel"), undefined);
});

test("a repository turned public between gathering and the commit sends no private listed document: the loop starts again on what GitHub says", async () => {
  const w = world();
  // Handbook and Guides are public, so the repository turning public pauses neither; Ben's document is private.
  const open = [{ folderId: "hb", visibility: "public", expiresAt: null }];
  Object.assign(w.store.get("folders/hb"), { visibility: "public", reach: open });
  Object.assign(w.store.get("folders/guides"), { reach: open });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await bens(w, "travel");
  await file(w, "travel", { folder: "guides", role: "editor" });
  let flipped = false;
  w.tap({
    before: (req, path) => {
      if (!flipped && req.method === "POST" && path.endsWith("/git/trees")) {
        flipped = true;
        Object.assign(w.gh.state.repos[7][0], { visibility: "public", private: false });
      }
    },
  });
  await w.pass();
  assert.ok(flipped);
  // Every commit made in the repository, one no branch names included: GitHub serves any of them by its SHA.
  for (const [key, c] of Object.entries(w.gh.state.commits).filter(([k]) => k.startsWith("101:"))) {
    assert.equal(w.files(c.tree)["docs/Guides/travel.md"], undefined, `commit ${key.slice(4, 11)} carries it`);
  }
  assert.equal(w.files()["docs/plan.md"], "# Plan\n", "Handbook's own still went");
  assert.equal(w.conn().visibility, "public", "what GitHub said is kept");
  assert.deepEqual(stateOf(w, "travel").slice(0, 2), ["held", "public-repo"]);
});

/** A second connection, on branch `notes` of the same repository, holding Ben's synced folder at `ben`. */
function notesBranch(w) {
  const { connectionId, pathId } = require("../lib/lib/github/ids.js");
  const C2 = connectionId(101, "notes");
  w.gh.state.branches[101].notes = { sha: BASE, tree: TREE0 };
  w.store.set(`githubConnections/${C2}`, { ...w.store.get(CONN), branch: "notes", claimsVersion: 1 });
  w.store.set(`githubConnections/${C2}/mappings/ben-notes`, mapping("ben", "ben"));
  w.store.set(`githubPaths/${pathId(101, "notes", "ben")}`, { conn: C2, repoId: 101, branch: "notes", path: "ben", folderId: "ben-notes" });
  w.store.set("folders/ben-notes", folder("ben-notes", "Ben's notes", null, [], "ben", { sync: { ...ROOT("ben-notes", "ben"), conn: C2, branch: "notes" } }));
  const notes = () => w.files(w.gh.state.branches[101].notes.tree);
  const pass2 = () => w.run(() => require("../lib/lib/github/reconcile.js").runPass(w.db, C2, { bucket: w.bucket, now: () => w.clock, sleep: async () => {} }));
  return { C2, notes, pass2 };
}

test("a folder moved into another synced tree kicks the connection a listing synced through and the one its home is in now, never once for each document, and one copy is left", async () => {
  const w = world();
  const { C2, notes, pass2 } = notesBranch(w);
  // Ben keeps Travel and two more in Trips, outside every tree; Dana lists all three in Guides for its people.
  w.store.set("folders/trips", folder("trips", "Trips", null, [], "ben"));
  for (const id of ["travel", "hotels", "trains"]) {
    await bens(w, id, { home: "trips" });
    await file(w, id, { folder: "guides", role: "editor" });
  }
  await w.pass();
  assert.deepEqual(Object.keys(w.files()).filter((p) => p.startsWith("docs/")).sort(), ["docs/Guides/hotels.md", "docs/Guides/trains.md", "docs/Guides/travel.md"]);
  const { organizeFolder } = require("../lib/lib/management.js");
  const seen = kickPaths(w);
  await w.run(() => organizeFolder(ctxOf(w, "ben"), "trips", "move", { parent: "ben-notes" }));
  assert.deepEqual(w.doc("travel").sync, { root: "ben-notes", conn: C2 }, "home wins, in Ben's tree");
  const twice = (rows) => [...rows, ...rows].sort();
  assert.deepEqual(kicksSince(w, seen).sort(), twice([[C, "folder", "trips", "sync.home"], [C2, "folder", "trips", "sync.home"]]), "each connection as it joins and once more at the end, never once for each document");
  w.clock += MIN;
  await w.pass();
  await pass2();
  assert.deepEqual(Object.keys(w.files()).filter((p) => p.startsWith("docs/")), [], "Guides holds none of them now");
  assert.deepEqual(Object.keys(notes()).filter((p) => p.startsWith("ben/")).sort(), ["ben/Trips/hotels.md", "ben/Trips/trains.md", "ben/Trips/travel.md"]);
  // And back out of Ben's tree: the listings are their sync home again.
  const again = kickPaths(w);
  await w.run(() => organizeFolder(ctxOf(w, "ben"), "trips", "move", { parent: null }));
  assert.deepEqual(w.doc("travel").sync, { root: "hb", conn: C, via: "guides" });
  assert.deepEqual(kicksSince(w, again).sort(), twice([[C, "folder", "trips", "sync.home"], [C2, "folder", "trips", "sync.home"]]));
  w.clock += MIN;
  await pass2();
  await w.pass();
  assert.deepEqual(Object.keys(notes()).filter((p) => p.startsWith("ben/")), []);
  assert.deepEqual(Object.keys(w.files()).filter((p) => p.startsWith("docs/")).sort(), ["docs/Guides/hotels.md", "docs/Guides/trains.md", "docs/Guides/travel.md"]);
});

// --- Fix round 2: rulings R60–R62 ----------------------------------------------------------------------------------

test("a placed document GitHub moved, held moved-on-github, that stops being public leaves the public repository at the place GitHub moved it to", async () => {
  const w = world();
  await bens(w, "travel", { extra: { visibility: "public" } });
  publicRepo(w);
  await file(w, "travel", { folder: "guides", role: "editor" });
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], "# Travel\n");
  // Someone moves it out of Guides on GitHub: Dana's listing, not Ana's, so the move waits for Dana, and its record keeps GitHub's place.
  w.push({ "docs/Guides/travel.md": null, "docs/travel.md": "# Travel\n" }, { renames: { "docs/Guides/travel.md": "docs/travel.md" } });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "travel").slice(0, 2), ["held", "moved-on-github"]);
  assert.equal(w.item("travel").moved, "docs/travel.md");
  // Ben makes it private: its file goes from where GitHub has it, which its record names (ruling R60).
  w.doc("travel").visibility = "private";
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(Object.keys(w.files()).filter((p) => p.startsWith("docs/")), [], "neither place holds it");
  assert.equal(w.commits()[0].message, "Remove docs/travel.md\n\n- docs/travel.md: removed (added to Guides by Dana R)", "the line names the file that went");
  assert.equal(w.item("travel"), undefined);
  assert.deepEqual(stateOf(w, "travel").slice(0, 2), ["held", "public-repo"]);
});

// --- A document that left its tree goes from GitHub wherever GitHub moved it (ruling R64) ---------------------------------------

test("a document taken out of a synced folder while GitHub renames that folder leaves GitHub from where GitHub moved it", async () => {
  // Seed 20261394 of the fuzz: the listing taken out, then the folder renamed on GitHub, both before a pass.
  const w = world();
  w.publish("setup", "guides", { title: "Setup", ...md("# Setup\n") });
  await bens(w, "travel");
  await file(w, "travel", { folder: "guides", role: "editor" });
  await w.pass();
  assert.deepEqual(Object.keys(w.files()).filter((p) => p.startsWith("docs/")).sort(), ["docs/Guides/setup.md", "docs/Guides/travel.md"]);
  await file(w, "travel", { removeFrom: "guides" });
  w.push(
    { "docs/Guides/setup.md": null, "docs/Guides/travel.md": null, "docs/Manuals/setup.md": "# Setup\n", "docs/Manuals/travel.md": "# Travel\n" },
    { renames: { "docs/Guides/setup.md": "docs/Manuals/setup.md", "docs/Guides/travel.md": "docs/Manuals/travel.md" } },
  );
  w.clock += MIN;
  await w.pass();
  assert.equal(w.store.get("folders/guides").name, "Manuals", "the folder followed GitHub");
  assert.deepEqual(Object.keys(w.files()).filter((p) => p.startsWith("docs/")), ["docs/Manuals/setup.md"], "and Travel, which left it, is gone from where GitHub put it");
  assert.equal(w.item("travel"), undefined, "nothing names it any more");
  assert.equal(w.doc("travel").sync, undefined);
});

test("a document its owner moves out of a synced folder while GitHub renames it leaves GitHub from where GitHub moved it", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("notes", "hb", { title: "Notes", ...md("# Notes\n") });
  w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  await w.pass();
  for (const id of ["plan", "notes"]) await w.run(() => moveDocument(ctxOf(w, "ana"), id, "plain"));
  // GitHub renames one and edits both on the way, which its history keeps.
  w.push({ "docs/plan.md": null, "docs/roadmap.md": "# Plan, edited\n", "docs/notes.md": "# Notes, edited\n" }, { renames: { "docs/plan.md": "docs/roadmap.md" } });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(Object.keys(w.files()).filter((p) => p.startsWith("docs/")), ["docs/other.md"]);
  assert.deepEqual([w.item("plan"), w.item("notes")], [undefined, undefined]);
  for (const id of ["plan", "notes"]) {
    assert.deepEqual([w.doc(id).folderId, w.doc(id).currentVersion, w.doc(id).trashed ?? null, w.doc(id).sync], ["plain", "v1", null, undefined], `${id}: nothing of GitHub's came home, and it stays where it was put`);
  }
  assert.equal(w.mapping("hb").state, "connected", "no removal of GitHub's was weighed");
});

test("a document whose sync home moves to another synced folder while GitHub renames its copy ends with one copy, where it syncs from now", async () => {
  const w = world({ maps: ["hb", "ben"] });
  await bens(w, "travel");
  await file(w, "travel", { folder: "guides", role: "editor" });
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], "# Travel\n");
  // Ben files it at home in his own synced folder, and GitHub renames the copy Dana's listing made.
  await file(w, "travel", { folder: "ben-notes" }, "ben");
  w.push({ "docs/Guides/travel.md": null, "docs/Guides/trip.md": "# Travel\n" }, { renames: { "docs/Guides/travel.md": "docs/Guides/trip.md" } });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(Object.keys(w.files()).filter((p) => p !== "README.md"), ["ben/travel.md"]);
  assert.deepEqual([w.item("travel").root, w.item("travel").path], ["ben-notes", "ben/travel.md"]);
  assert.deepEqual(stateOf(w, "travel"), ["synced", undefined, "ben/travel.md"]);
});

test("a document whose sync home moved to another synced folder takes nothing of GitHub's edit to its old copy, which goes", async () => {
  const w = world({ maps: ["hb", "ben"] });
  await bens(w, "travel");
  await file(w, "travel", { folder: "guides", role: "editor" });
  await w.pass();
  await file(w, "travel", { folder: "ben-notes" }, "ben");
  w.push({ "docs/Guides/travel.md": "# Travel, edited on GitHub\n" });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("travel").currentVersion, "v1", "its record's tree is not where it is any more: the edit stays in GitHub's history");
  assert.deepEqual(Object.keys(w.files()).filter((p) => p !== "README.md"), ["ben/travel.md"]);
  assert.equal(w.files()["ben/travel.md"], "# Travel\n");
  assert.deepEqual(stateOf(w, "travel"), ["synced", undefined, "ben/travel.md"]);
});

test("a document in a folder put in the Trash that GitHub edits keeps GitHub's edit and its record, and once restored settles as any conflict does", async () => {
  const w = world();
  w.publish("setup", "guides", { title: "Setup", ...md("# Setup\n") });
  w.publish("deploy", "guides", { title: "Deploy", ...md("# Deploy\n") });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  // Guides goes to the Trash with what it holds, and Plan on its own; GitHub edits one of each before the next pass.
  await w.run(() => trashFolder(ctxOf(w, "ana"), "guides"));
  await w.run(() => trashDocument(ctxOf(w, "ana"), "plan"));
  w.push({ "docs/Guides/setup.md": "# Setup, edited on GitHub\n", "docs/plan.md": "# Plan, edited on GitHub\n" });
  w.clock += MIN;
  await w.pass();
  // The Trash is no departure: GitHub's edit is a conflict, which keeps its file and its record (ruling R69).
  assert.equal(w.files()["docs/Guides/setup.md"], "# Setup, edited on GitHub\n", "GitHub keeps its edit");
  assert.equal(w.files()["docs/plan.md"], "# Plan, edited on GitHub\n", "as it does for a document trashed on its own");
  assert.equal(w.files()["docs/Guides/deploy.md"], undefined, "what GitHub left alone goes with the folder");
  for (const id of ["setup", "plan"]) assert.deepEqual([w.item(id)?.version, w.item(id)?.paths], ["v1", { [`docs/${id === "setup" ? "Guides/" : ""}${id}.md`]: gitSha(`# ${id[0].toUpperCase()}${id.slice(1)}\n`) }], `${id}'s record stays`);
  assert.equal(w.item("deploy"), undefined);
  // Restored, each is unchanged in Bikeshed since its record, so GitHub's edit comes home and both are synced.
  await w.run(() => restoreFolder(ctxOf(w, "ana"), "guides"));
  await w.run(() => restoreDocument(ctxOf(w, "ana"), "plan"));
  w.clock += MIN;
  await w.pass();
  for (const [id, path] of [["setup", "docs/Guides/setup.md"], ["plan", "docs/plan.md"]]) {
    assert.equal(w.doc(id).currentVersion, "v2", `${id} took GitHub's edit`);
    assert.deepEqual(stateOf(w, id), ["synced", undefined, path]);
  }
  assert.equal(w.files()["docs/Guides/deploy.md"], "# Deploy\n", "and what went with the folder is sent back");
});

test("a document in a folder put in the Trash that GitHub renames keeps its record, and once restored has one copy, where GitHub put it", async () => {
  const w = world();
  w.publish("setup", "guides", { title: "Setup", ...md("# Setup\n") });
  w.publish("deploy", "guides", { title: "Deploy", ...md("# Deploy\n") });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  await w.run(() => trashFolder(ctxOf(w, "ana"), "guides"));
  w.push({ "docs/Guides/setup.md": null, "docs/Guides/setup2.md": "# Setup\n" }, { renames: { "docs/Guides/setup.md": "docs/Guides/setup2.md" } });
  w.clock += MIN;
  await w.pass();
  // A rename is GitHub's change as surely as an edit: a conflict, which keeps the record and GitHub's file (rulings R69, R72).
  assert.equal(w.files()["docs/Guides/setup2.md"], "# Setup\n");
  assert.deepEqual([w.item("setup")?.path, w.item("setup")?.moved], ["docs/Guides/setup.md", "docs/Guides/setup2.md"], "its record stays, keeping where GitHub put it");
  await w.run(() => restoreFolder(ctxOf(w, "ana"), "guides"));
  for (let i = 0; i < 3; i++) {
    w.clock += MIN;
    await w.pass();
  }
  assert.deepEqual(Object.keys(w.files()).filter((p) => p.startsWith("docs/Guides/")).sort(), ["docs/Guides/deploy.md", "docs/Guides/setup2.md"], "one copy of it, where GitHub put it");
  assert.equal(w.doc("setup").fileName, "setup2.md");
  assert.deepEqual(stateOf(w, "setup"), ["synced", undefined, "docs/Guides/setup2.md"]);
});

test("a document its owner moves to another synced folder and puts in the Trash, which GitHub renames, is held as a conflict, keeping its record", async () => {
  const w = world({ maps: ["hb", "ben"] });
  w.publish("setup", "guides", { title: "Setup", ...md("# Setup\n") });
  await bens(w, "travel");
  await file(w, "travel", { folder: "guides", role: "editor" });
  await w.pass();
  await file(w, "travel", { folder: "ben-notes" }, "ben");
  await w.run(() => trashDocument(ctxOf(w, "ben"), "travel"));
  w.push({ "docs/Guides/travel.md": null, "docs/Guides/trip.md": "# Travel\n" }, { renames: { "docs/Guides/travel.md": "docs/Guides/trip.md" } });
  w.clock += MIN;
  await w.pass();
  // In the Trash it has not left Handbook: GitHub's rename is a conflict, as for any document in the Trash (ruling R69).
  assert.equal(w.files()["docs/Guides/trip.md"], "# Travel\n");
  assert.deepEqual([w.item("travel")?.root, w.item("travel")?.path, w.item("travel")?.moved], ["hb", "docs/Guides/travel.md", "docs/Guides/trip.md"]);
  assert.equal(w.files()["ben/travel.md"], undefined);
});

test("a document in the Trash that GitHub moved out of its folder keeps its record when GitHub then moves the rest of the folder (ruling 4b-R55)", async () => {
  const w = world();
  w.publish("setup", "guides", { title: "Setup", ...md("# Setup\n") });
  w.publish("deploy", "guides", { title: "Deploy", ...md("# Deploy\n") });
  await w.pass();
  await w.run(() => trashDocument(ctxOf(w, "ana"), "setup"));
  w.push({ "docs/Guides/setup.md": null, "docs/setup.md": "# Setup\n" }, { renames: { "docs/Guides/setup.md": "docs/setup.md" } });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.item("setup")?.path, w.item("setup")?.moved], ["docs/Guides/setup.md", "docs/setup.md"], "a conflict, its record keeping where GitHub put it (ruling R72)");
  // Nothing is left at docs/Guides once GitHub moves Deploy: the folder may not move whole while Setup's rename waits.
  w.push({ "docs/Guides/deploy.md": null, "docs/moved/deploy.md": "# Deploy\n" }, { renames: { "docs/Guides/deploy.md": "docs/moved/deploy.md" } });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.item("setup")?.path, w.item("setup")?.moved], ["docs/Guides/setup.md", "docs/setup.md"], "Setup's record stays, keeping where GitHub has it");
  assert.equal(w.files()["docs/setup.md"], "# Setup\n", "and GitHub's copy");
  assert.deepEqual(stateOf(w, "deploy"), ["synced", undefined, "docs/moved/deploy.md"], "Deploy moves alone");
});

test("a new document is never named where a document in the Trash keeps its record, so it never waits on a name nobody chose (ruling 4b-R54)", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  // GitHub changes it, and Ana puts it in the Trash before a pass sees that: its record stays, a conflict (ruling R69).
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  await w.run(() => trashDocument(ctxOf(w, "ana"), "plan"));
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "plan").slice(0, 2), ["held", "changed-on-github"]);
  assert.equal(w.item("plan")?.path, "docs/plan.md", "its record is kept");
  // A new document of that title, with no file name yet: the send names it.
  w.publish("plan2", "hb", { title: "Plan", ...md("# Another plan\n") });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("plan2").fileName, "plan-2.md", "never plan.md, which the kept record writes");
  assert.deepEqual(stateOf(w, "plan2"), ["synced", undefined, "docs/plan-2.md"]);
  assert.equal(w.files()["docs/plan.md"], "# Plan, edited on GitHub\n", "GitHub's copy stays");
});

test("deleting for good a document held in the Trash for GitHub's move lets go of its record, and GitHub's copy comes in as a new document on the next pass", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  await w.run(() => trashDocument(ctxOf(w, "ana"), "plan"));
  w.push({ "docs/plan.md": null, "docs/archive/plan.md": "# Plan\n" }, { renames: { "docs/plan.md": "docs/archive/plan.md" } });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "plan").slice(0, 2), ["held", "changed-on-github"], "GitHub's move of it in the Trash is a conflict (ruling R72)");
  assert.deepEqual([w.item("plan")?.path, w.item("plan")?.moved], ["docs/plan.md", "docs/archive/plan.md"]);
  // Deleted for good: nothing is left in Bikeshed to settle the conflict with, so its record goes, and GitHub's copy stays.
  assert.equal(await w.run(() => require("../lib/lib/purge.js").purgeDocument(w.db, "plan", { ownerUid: "u-ana" })), "purged");
  w.clock += MIN;
  await w.pass();
  assert.equal(w.item("plan"), undefined, "its record goes");
  assert.equal(w.files()["docs/archive/plan.md"], "# Plan\n", "GitHub's copy stays, as it was");
  // No record names that copy now: the next pass brings it in as a new document, so neither side is written over.
  w.clock += MIN;
  await w.pass();
  const arrived = [...w.store.keys()].filter((k) => /^docs\/[^/]+$/.test(k) && k !== "docs/plan" && w.store.get(k).sync?.path === "docs/archive/plan.md");
  assert.equal(arrived.length, 1, "one new document, where GitHub has it");
  const id = arrived[0].slice("docs/".length);
  assert.deepEqual(stateOf(w, id), ["synced", undefined, "docs/archive/plan.md"]);
  assert.equal(w.item(id)?.path, "docs/archive/plan.md", "its record names GitHub's copy");
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "docs/archive/plan.md"], "and GitHub holds just that copy");
  assert.deepEqual(w.doc("plan"), { purgedAt: w.doc("plan").purgedAt }, "the document deleted for good stays a tombstone");
});

/** The documents a pass made, by id, other than `known`: what came in from GitHub. */
const madeBesides = (w, known) => [...w.store.keys()].filter((k) => /^docs\/[^/]+$/.test(k) && !known.includes(k.slice("docs/".length))).map((k) => k.slice("docs/".length));

test("deleting for good a document held in the Trash for GitHub's edit lets go of its record, deletes nothing on GitHub, and GitHub's copy comes in as a new document on the next pass (ruling 5a-R11)", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  await w.run(() => trashDocument(ctxOf(w, "ana"), "plan"));
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "plan").slice(0, 2), ["held", "changed-on-github"], "GitHub's edit of it in the Trash is a conflict (ruling R69)");
  assert.deepEqual([w.conn().status?.state, w.conn().status?.description], ["failure", "Bikeshed: 1 not synced"], "which the commit status counts");
  assert.equal(await w.run(() => require("../lib/lib/purge.js").purgeDocument(w.db, "plan", { ownerUid: "u-ana" })), "purged");
  w.clock += MIN;
  await w.pass();
  assert.equal(w.item("plan"), undefined, "its record goes");
  assert.equal(w.files()["docs/plan.md"], "# Plan, edited on GitHub\n", "GitHub's copy stays, as GitHub made it");
  assert.deepEqual([w.conn().status?.sha, w.conn().status?.state], [w.head().sha, "success"], "nothing is left that isn't synced");
  w.clock += MIN;
  await w.pass();
  const arrived = madeBesides(w, ["plan"]);
  assert.equal(arrived.length, 1, "one new document");
  assert.deepEqual(stateOf(w, arrived[0]), ["synced", undefined, "docs/plan.md"], "where GitHub has it");
  assert.deepEqual(Object.keys(w.item(arrived[0]).paths), ["docs/plan.md"]);
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "docs/plan.md"], "and nothing was deleted on GitHub");
  assert.equal(w.conn().status?.state, "success");
});

test("deleting for good a document GitHub left as agreed, before a pass saw it in the Trash, takes it off GitHub as the Trash does", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  await w.pass();
  await w.run(() => trashDocument(ctxOf(w, "ana"), "plan"));
  assert.equal(await w.run(() => require("../lib/lib/purge.js").purgeDocument(w.db, "plan", { ownerUid: "u-ana" })), "purged");
  w.clock += MIN;
  await w.pass();
  assert.equal(w.item("plan"), undefined, "its record goes");
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "docs/other.md"], "and so does its file: GitHub changed nothing of it");
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(madeBesides(w, ["plan", "other"]), [], "nothing comes in");
});

test("deleting for good a directory document held in the Trash for GitHub's edit of one of its files keeps both on GitHub, and they come in together as one new document (ruling 5a-R11)", async () => {
  const w = world();
  w.publish("guide", "hb", { title: "Guide", files: { "index.md": "# Guide\n", "index.html": "<p>Guide</p>", "notes.txt": "notes\n" }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  await w.pass();
  assert.deepEqual(Object.keys(w.item("guide").paths).sort(), ["docs/guide/index.md", "docs/guide/notes.txt"]);
  await w.run(() => trashDocument(ctxOf(w, "ana"), "guide"));
  w.push({ "docs/guide/notes.txt": "notes, edited on GitHub\n" });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "guide").slice(0, 2), ["held", "changed-on-github"]);
  assert.equal(await w.run(() => require("../lib/lib/purge.js").purgeDocument(w.db, "guide", { ownerUid: "u-ana" })), "purged");
  w.clock += MIN;
  await w.pass();
  assert.equal(w.item("guide"), undefined, "its record goes");
  // GitHub's copy is a whole: the page GitHub left as it was stays beside the file GitHub changed.
  assert.deepEqual(
    Object.fromEntries(Object.entries(w.files()).filter(([p]) => p.startsWith("docs/guide/"))),
    { "docs/guide/index.md": "# Guide\n", "docs/guide/notes.txt": "notes, edited on GitHub\n" },
    "nothing of it deleted on GitHub",
  );
  w.clock += MIN;
  await w.pass();
  const arrived = madeBesides(w, ["guide"]);
  assert.equal(arrived.length, 1, "one new document");
  assert.deepEqual(Object.keys(w.item(arrived[0]).paths).sort(), ["docs/guide/index.md", "docs/guide/notes.txt"], "holding both files");
  assert.equal(w.conn().status?.state, "success");
});

// --- A folder no pass reads keeps GitHub's renames of what Bikeshed last sent it (ruling 5a-R10) ------------------------

/**
 * Ana's Handbook holding d00 to d03 and Ben's folder holding bn, sent; then GitHub edits d03, so the pass that takes it home gives
 * Handbook a compare base of its own, the head it read, which Bikeshed's later commits for it are after.
 */
async function handbookWithABase() {
  const w = world({ maps: ["hb", "ben"] });
  for (const d of ["d00", "d01", "d02", "d03"]) w.publish(d, "hb", { title: d, ...md(`# ${d}\n`) });
  w.publish("bn", "ben-notes", { title: "bn", by: "ben", ...md("# bn\n") });
  await w.pass();
  w.push({ "docs/d03.md": "# d03, edited on GitHub\n" });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.mapping("hb").seenSha, w.head().sha, "Handbook compares from the head it read");
  w.clock += MIN;
  return w;
}

/** A pass that dies once GitHub has moved the branch to its commit, before its records: only the write-ahead knows what it agreed. */
async function diesAtItsRef(w) {
  let lost = false;
  w.tap({
    after: (req) => {
      if (req.method === "PATCH" && !lost) {
        lost = true;
        throw new TypeError("fetch failed", { cause: Object.assign(new Error("other side closed"), { code: "UND_ERR_SOCKET" }) });
      }
    },
  });
  await assert.rejects(w.pass());
  setTransport(w.gh.transport);
  w.clock += require("../lib/lib/github/lease.js").LEASE_MS + MIN;
}

/** A pass that dies right after the breaker pauses `root`, before it moves that folder's compare to the head it read. */
async function diesOncePaused(w, root) {
  const { store } = w;
  const own = { set: store.set, delete: store.delete, clear: store.clear };
  let dead = false;
  let restoring = false;
  const died = () => {
    throw Object.assign(new Error("the pass died"), { code: 14 });
  };
  store.set = function (k, v) {
    if (dead && !restoring) died();
    const out = own.set.call(store, k, v);
    if (k === `${CONN}/mappings/${root}` && v?.state === "paused" && !restoring) queueMicrotask(() => (dead = true));
    return out;
  };
  store.delete = function (k) {
    if (dead && !restoring) died();
    return own.delete.call(store, k);
  };
  // A transaction that fails puts the store back as it was: that is no write of the dead pass's.
  store.clear = function () {
    restoring = true;
    queueMicrotask(() => (restoring = false));
    return own.clear.call(store);
  };
  w.tap({ before: () => (dead ? Promise.reject(new TypeError("fetch failed")) : undefined) });
  try {
    await w.pass();
  } catch (error) {
    if (!dead) throw error;
  } finally {
    Object.assign(store, own);
    setTransport(w.gh.transport);
  }
  assert.ok(dead, "the pass died once it paused the folder");
  w.clock += require("../lib/lib/github/lease.js").LEASE_MS + MIN;
}

test("GitHub's rename of a restored page is followed after Put them back, never read as a removal", async () => {
  const w = await handbookWithABase();
  await w.run(() => trashDocument(ctxOf(w, "ana"), "d02"));
  await w.pass();
  w.clock += MIN;
  await w.run(() => restoreDocument(ctxOf(w, "ana"), "d02"));
  // The pass sending it back dies once its commit is in; the next settles its record from the write-ahead, trips Handbook's breaker
  // over GitHub's two removals and dies before Handbook compares from the head it read, so Handbook waits at a head d02 wasn't at.
  await diesAtItsRef(w);
  w.push({ "docs/d00.md": null, "docs/d01.md": null });
  await diesOncePaused(w, "hb");
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason], ["paused", "deletes"]);
  assert.notEqual(w.mapping("hb").seenSha, w.item("d02").commit, "Handbook compares from before the commit that sent d02 back");
  // GitHub renames d02 while Handbook waits, and Ben's next send moves the connection's head past that rename.
  w.push({ "docs/d02.md": null, "docs/d02-r.md": "# d02\n" }, { renames: { "docs/d02.md": "docs/d02-r.md" } });
  w.publish("bn", "ben-notes", { by: "ben", ...md("# bn, again\n") });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.conn().headSha, w.head().sha, "the connection's head is past GitHub's rename");
  await w.op({ op: "putBack", folderId: "hb" });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("d02").fileName, "d02-r.md", "GitHub's rename is followed");
  assert.ok(!w.doc("d02").trashed, "and it stays out of the Trash");
  assert.deepEqual(w.mapping("hb").deletes?.items.map((i) => i.docId), ["d00", "d01"], "and never counted as a removal");
  await w.op({ op: "applyDeletes", folderId: "hb" });
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.pass();
  }
  assert.ok(!w.doc("d02").trashed, "Put them in the Trash takes only GitHub's removals");
  assert.deepEqual(stateOf(w, "d02"), ["synced", undefined, "docs/d02-r.md"]);
  assert.deepEqual(Object.keys(w.files()).filter((p) => p.startsWith("docs/d02")), ["docs/d02-r.md"], "one copy, where GitHub put it");
});

test("GitHub's rename of a document Bikeshed just sent, made while its folder is paused by hand, is followed on resume, never read as a removal", async () => {
  const w = await handbookWithABase();
  w.publish("nw", "hb", { title: "nw", ...md("# nw\n") });
  await w.pass();
  assert.notEqual(w.mapping("hb").seenSha, w.item("nw").commit, "the commit that sent nw is after the head Handbook compares from");
  w.clock += MIN;
  await w.op({ op: "pause", folderId: "hb" });
  w.push({ "docs/nw.md": null, "docs/nw2.md": "# nw\n" }, { renames: { "docs/nw.md": "docs/nw2.md" } });
  w.publish("bn", "ben-notes", { by: "ben", ...md("# bn, again\n") });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.conn().headSha, w.head().sha, "Ben's send moved the connection's head past GitHub's rename");
  await w.op({ op: "resume", folderId: "hb" });
  w.clock += MIN;
  await w.pass();
  assert.ok(!w.doc("nw").trashed, "never put in the Trash");
  assert.equal(w.doc("nw").fileName, "nw2.md", "GitHub's rename is followed");
  assert.deepEqual(stateOf(w, "nw"), ["synced", undefined, "docs/nw2.md"]);
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(Object.keys(w.files()).filter((p) => p.startsWith("docs/nw")), ["docs/nw2.md"], "one copy, where GitHub put it");
  assert.equal([...w.store.keys()].filter((k) => /^docs\/[^/]+$/.test(k) && w.store.get(k).sync?.path === "docs/nw2.md").length, 1, "and no second document of it");
});

// --- A document whose record's folder is paused waits for it (ruling R65) ----------------------------------------------

/**
 * Handbook holding Ana's Setup in Guides and her `extra` documents, Dana's listings of Ben's Travel and of `listed` in Guides,
 * and Ben's folder, all sent. Then, before one pass, GitHub removes `removed` and renames Travel's copy to docs/Moved, and Ben
 * files Travel at home in his own synced folder: the removals trip Handbook's breaker in the pass that would move it.
 */
async function trippedWhileMoving(w, { extra = [], listed = [], removed }) {
  w.publish("setup", "guides", { title: "Setup", ...md("# Setup\n") });
  for (const id of extra) w.publish(id, "hb", { title: id, ...md(`# ${id}\n`) });
  for (const id of ["travel", ...listed]) {
    await bens(w, id);
    await file(w, id, { folder: "guides", role: "editor" });
  }
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], "# Travel\n");
  await file(w, "travel", { folder: "ben-notes" }, "ben");
  w.push({ ...Object.fromEntries(removed.map((p) => [p, null])), "docs/Guides/travel.md": null, "docs/Moved/travel.md": "# Travel\n" }, { renames: { "docs/Guides/travel.md": "docs/Moved/travel.md" } });
  // What it agreed, and, once ingest has read GitHub's rename, where GitHub put it.
  const record = JSON.stringify({ ...w.item("travel"), moved: "docs/Moved/travel.md" });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason], ["paused", "deletes"]);
  // Its record is Handbook's, which the pass leaves alone, and so it waits, wherever it syncs from now.
  assert.equal(w.files()["ben/travel.md"], undefined, "nothing written where it syncs from now");
  assert.equal(w.files()["docs/Moved/travel.md"], "# Travel\n", "nor removed where GitHub put it");
  assert.equal(JSON.stringify(w.item("travel")), record, "its record stays Handbook's, keeping where GitHub put it");
  // It says it waits for Handbook, by its path on the branch (ruling R70).
  assert.deepEqual(stateOf(w, "travel"), ["held", "folder-paused", "docs/Guides/travel.md"]);
  assert.deepEqual([w.doc("travel").sync.detail, w.doc("travel").sync.version], [["docs"], "v1"]);
  // A later pass while it waits changes nothing of it either.
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["ben/travel.md"], undefined);
  assert.equal(JSON.stringify(w.item("travel")), record);
}

/** One copy of Travel, where it syncs from now, and nothing of it where GitHub had moved it. */
function oneCopy(w) {
  assert.deepEqual(Object.keys(w.files()).filter((p) => p.startsWith("ben/") || p.includes("travel")), ["ben/travel.md"]);
  assert.deepEqual([w.item("travel").root, w.item("travel").path], ["ben-notes", "ben/travel.md"]);
  assert.deepEqual(stateOf(w, "travel"), ["synced", undefined, "ben/travel.md"]);
}

test("a document whose sync home moves while its old folder trips the breaker on a listing's removal waits, and has one copy once Put them in the Trash is answered", async () => {
  // Seed 20261211 of the fuzz: a listing and a document removed at once trip the breaker in the pass that would move Travel.
  const w = world({ maps: ["hb", "ben"] });
  await trippedWhileMoving(w, { extra: ["c"], listed: ["visa"], removed: ["docs/c.md", "docs/Guides/visa.md"] });
  assert.deepEqual(w.mapping("hb").deletes.items.map((i) => i.path), ["docs/Guides/visa.md", "docs/c.md"], "the listing counted with the document");
  await w.run(() => manageMapping(ctxOf(w, "ana"), "applyDeletes", "hb"));
  for (let i = 0; i < 3; i++) {
    w.clock += MIN;
    await w.pass();
  }
  assert.equal(w.mapping("hb").state, "connected");
  assert.deepEqual([w.doc("c").trashed?.by, w.doc("visa").placedIn], ["u-ana", []], "the removals went through");
  oneCopy(w);
});

test("a document whose sync home moves while its old folder trips the breaker waits, and has one copy once Put them back on GitHub is answered", async () => {
  const w = world({ maps: ["hb", "ben"] });
  await trippedWhileMoving(w, { extra: ["a", "c"], removed: ["docs/a.md", "docs/c.md"] });
  await w.run(() => manageMapping(ctxOf(w, "ana"), "putBack", "hb"));
  for (let i = 0; i < 3; i++) {
    w.clock += MIN;
    await w.pass();
  }
  assert.equal(w.mapping("hb").state, "connected");
  assert.deepEqual([w.files()["docs/a.md"], w.files()["docs/c.md"]], ["# a\n", "# c\n"], "what GitHub removed is back");
  oneCopy(w);
});

/** Ben's public Travel, listed by Dana in Guides with Editor, sent to a public repository; Ben's folder public too, and Dana can edit it. */
async function publicTravelInGuides(w) {
  await bens(w, "travel", { extra: { visibility: "public" } });
  publicRepo(w);
  const benNotes = w.store.get("folders/ben-notes");
  if (benNotes) {
    Object.assign(benNotes, { visibility: "public", reach: [{ folderId: "ben-notes", visibility: "public", expiresAt: null }], editors: ["dana@example.com"] });
    for (const key of ["members", "suggesterMembers", "editorMembers"]) benNotes[key] = [...benNotes[key], "dana@example.com"].sort();
  }
  await file(w, "travel", { folder: "guides", role: "editor" });
}

/** What a pass of `w` asked GitHub to write, and how many trees it posted. */
const writesOf = (w) => w.gh.requests.filter((r) => r.method !== "GET");
const treePosts = (w) => w.gh.requests.filter((r) => r.method === "POST" && r.path.endsWith("/git/trees")).length;

test("a listing that may not be public waits while its folder, the connection's only one, is paused, and leaves GitHub with the first pass once it is sent again", async () => {
  const w = world();
  await publicTravelInGuides(w);
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], "# Travel\n");
  Object.assign(w.mapping("hb"), { state: "paused", reason: "by-owner" });
  w.doc("travel").visibility = "private";
  const head = w.head().sha;
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    w.gh.requests.length = 0;
    await w.pass();
    // The first says, as the commit status, that the folder is paused (lib/github/status.ts); the second has nothing new to say.
    const said = i === 0 ? [["POST", `/repositories/101/statuses/${head}`, "error", "Bikeshed paused docs"]] : [];
    assert.deepEqual(writesOf(w).map((r) => [r.method, r.path, r.json?.state, r.json?.description]), said, `pass ${i + 1} commits nothing: a pause freezes its folder on GitHub (ruling R76)`);
  }
  assert.equal(w.head().sha, head);
  assert.equal(w.files()["docs/Guides/travel.md"], "# Travel\n", "its copy stays as it is while the folder is paused");
  assert.deepEqual(stateOf(w, "travel"), ["held", "folder-paused", "docs/Guides/travel.md"], "and it says it waits for that folder");
  assert.deepEqual(w.doc("travel").sync.detail, ["docs"]);
  // Sent again: the first pass takes it out, and no commit for it comes before that.
  Object.assign(w.mapping("hb"), { state: "connected" });
  delete w.mapping("hb").reason;
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], undefined);
  assert.equal(w.item("travel"), undefined);
  assert.deepEqual(stateOf(w, "travel").slice(0, 2), ["held", "public-repo"]);
});

/** Everything Bikeshed holds but the kicks, and of the connection what every pass writes on it, its lease and when it last checked GitHub. */
const quiet = (w) =>
  JSON.stringify(
    [...w.store.entries()]
      .filter(([k]) => !k.startsWith("githubKicks/"))
      .map(([k, v]) => {
        if (k !== CONN) return [k, v];
        const { lease, checkedAt, ...rest } = v;
        return [k, rest];
      })
      .sort(([a], [b]) => (a < b ? -1 : 1)),
  );

test("a quiet pass over a paused folder holding a listing that may not be public writes nothing to either side", async () => {
  const w = world();
  await publicTravelInGuides(w);
  await w.pass();
  Object.assign(w.mapping("hb"), { state: "paused", reason: "by-owner" });
  w.doc("travel").visibility = "private";
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "travel").slice(0, 2), ["held", "folder-paused"]);
  for (let i = 0; i < 2; i++) {
    const before = quiet(w);
    w.clock += MIN;
    w.gh.requests.length = 0;
    await w.pass();
    assert.deepEqual(writesOf(w), [], `pass ${i + 1}: nothing to GitHub`);
    assert.equal(quiet(w), before, `pass ${i + 1}: its status reads so already, so nothing is written`);
  }
});

test("the paused-folder status step stops at the pass's deadline once the pass has done something", async () => {
  const w = world();
  await publicTravelInGuides(w);
  await w.pass();
  Object.assign(w.mapping("hb"), { state: "paused", reason: "by-owner" });
  w.doc("travel").visibility = "private";
  const { holdPausedWithheld } = require("../lib/lib/github/send.js");
  const p = { db: w.db, connId: C, worked: true, deadline: w.clock - 1, now: () => w.clock, attempt: "x", restarts: 0, hardStop: w.clock, gatherStop: w.clock };
  const out = await w.run(() => holdPausedWithheld(p, w.conn(), [["hb", w.mapping("hb")]]));
  assert.equal(out, "deadline");
  assert.equal(w.doc("travel").sync.state, "synced", "nothing read or written past it");
});

/** `db`, counting the documents its queries answer and its `getAll` reads; a transaction's own reads are the lease's and the write's, not counted. */
function counting(db, { maxPages = Infinity } = {}) {
  const reads = { queried: 0, got: 0 };
  let pages = 0;
  const wrap = (o) =>
    new Proxy(o, {
      get(t, k) {
        const v = t[k];
        if (typeof v !== "function" || k === "runTransaction") return typeof v === "function" ? v.bind(t) : v;
        return (...args) => {
          if (k === "getAll") reads.got += args.length;
          const r = v.apply(t, args);
          if (r && typeof r.then === "function")
            return r.then((res) => {
              if (!Array.isArray(res?.docs)) return res;
              // A read that never stops paging fails here, rather than hanging the run.
              if (++pages > maxPages) throw new Error(`more than ${maxPages} pages read`);
              reads.queried += res.docs.length;
              return res;
            });
          return r && typeof r === "object" ? wrap(r) : r;
        };
      },
    });
  return { db: wrap(db), reads };
}

test("holdPausedWithheld reads only listing records: 200 records at home in the paused folder and 2 listings cost 2 record reads and 2 documents", async () => {
  const w = world();
  await publicTravelInGuides(w);
  await w.pass();
  Object.assign(w.mapping("hb"), { state: "paused", reason: "by-owner" });
  w.doc("travel").visibility = "private";
  // 200 documents at home in the folder, each with its record, and a second listing whose document is gone.
  for (let i = 0; i < 200; i++) w.store.set(`${CONN}/items/home${String(i).padStart(3, "0")}`, { root: "hb", path: `docs/h${i}.md`, paths: { "index.md": `docs/h${i}.md` }, version: "v1", commit: w.head().sha });
  w.store.set(`${CONN}/items/zz-listed`, { root: "hb", path: "docs/Guides/zz.md", paths: { "index.md": "docs/Guides/zz.md" }, version: "v1", by: "u-dana" });
  assert.equal(w.store.get(`${CONN}/items/travel`).by, "u-dana", "Travel's record names who listed it");
  const { holdPausedWithheld } = require("../lib/lib/github/send.js");
  const { db, reads } = counting(w.db);
  const p = { db, connId: C, holder: "h-test", run: "r-test", worked: false, deadline: w.clock + MIN, now: () => w.clock, restarts: 0, hardStop: w.clock + MIN, gatherStop: w.clock + MIN };
  // The pass's lease, as a pass holding it has it.
  w.conn().lease = { holder: "h-test", run: "r-test", until: Timestamp.fromMillis(w.clock + MIN) };
  const out = await w.run(() => holdPausedWithheld(p, w.conn(), [["hb", w.mapping("hb")]]));
  assert.equal(out, "done");
  assert.deepEqual(reads, { queried: 2, got: 2 }, "the two listings' records, then their two documents: never a record at home there");
  assert.deepEqual(stateOf(w, "travel").slice(0, 2), ["held", "folder-paused"]);
});

test("holdPausedWithheld pages through more listings than a page holds, by who listed each and then its id, reading each once", async () => {
  const w = world();
  await publicTravelInGuides(w);
  await w.pass();
  Object.assign(w.mapping("hb"), { state: "paused", reason: "by-owner" });
  // 449 more listings by three people, their ids out of step with who listed them, beside Travel's by Dana.
  const who = ["u-ana", "u-zed", "u-dana"];
  for (let i = 0; i < 449; i++) w.store.set(`${CONN}/items/l${String(448 - i).padStart(3, "0")}`, { root: "hb", path: `docs/Guides/l${i}.md`, paths: { "index.md": `docs/Guides/l${i}.md` }, version: "v1", by: who[i % 3] });
  const { holdPausedWithheld } = require("../lib/lib/github/send.js");
  const { db, reads } = counting(w.db, { maxPages: 10 });
  const p = { db, connId: C, holder: "h-test", run: "r-test", worked: false, deadline: w.clock + MIN, now: () => w.clock, restarts: 0, hardStop: w.clock + MIN, gatherStop: w.clock + MIN };
  assert.equal(await w.run(() => holdPausedWithheld(p, w.conn(), [["hb", w.mapping("hb")]])), "done");
  assert.deepEqual(reads, { queried: 450, got: 450 }, "three pages, every listing once");
});

/** `db`, refusing any query ranged on `by` as Firestore refuses one whose index is still building: FAILED_PRECONDITION. */
function indexBuilding(db) {
  const refused = { count: 0 };
  const wrap = (o, ranged) =>
    new Proxy(o, {
      get(t, k) {
        const v = t[k];
        if (typeof v !== "function" || k === "runTransaction") return typeof v === "function" ? v.bind(t) : v;
        return (...args) => {
          if (k === "get" && ranged) {
            refused.count++;
            return Promise.reject(Object.assign(new Error("9 FAILED_PRECONDITION: The query requires an index."), { code: 9 }));
          }
          const r = v.apply(t, args);
          return r && typeof r === "object" && typeof r.then !== "function" ? wrap(r, ranged || (k === "where" && args[0] === "by")) : r;
        };
      },
    });
  return { db: wrap(db, false), refused };
}

test("holdPausedWithheld reads every record of a paused folder while Firestore still builds the index, and still holds each listing", async () => {
  const w = world();
  await publicTravelInGuides(w);
  await w.pass();
  Object.assign(w.mapping("hb"), { state: "paused", reason: "by-owner" });
  w.doc("travel").visibility = "private";
  for (let i = 0; i < 3; i++) w.store.set(`${CONN}/items/home${i}`, { root: "hb", path: `docs/h${i}.md`, paths: { "index.md": `docs/h${i}.md` }, version: "v1", commit: w.head().sha });
  const { holdPausedWithheld } = require("../lib/lib/github/send.js");
  const { db, refused } = indexBuilding(w.db);
  const p = { db, connId: C, holder: "h-test", run: "r-test", worked: false, deadline: w.clock + MIN, now: () => w.clock, restarts: 0, hardStop: w.clock + MIN, gatherStop: w.clock + MIN };
  w.conn().lease = { holder: "h-test", run: "r-test", until: Timestamp.fromMillis(w.clock + MIN) };
  assert.equal(await w.run(() => holdPausedWithheld(p, w.conn(), [["hb", w.mapping("hb")]])), "done", "the pass goes on");
  assert.equal(refused.count, 1, "the narrow read is asked once, then every record is read");
  assert.deepEqual(stateOf(w, "travel").slice(0, 2), ["held", "folder-paused"], "the listing is held all the same");
});

test("a listing's removal after GitHub's edit to it came in names who added it where its record says, not who lists it now", async () => {
  // Dana adds Travel to Guides; Ana lists it in Handbook; Dana takes hers out, so it syncs from Ana's listing while its record and
  // GitHub's copy are still in Guides. GitHub edits that copy, which comes in, and Travel turns private, so the copy goes.
  const w = world();
  await bens(w, "travel", { extra: { visibility: "public", editors: ["ana@example.com", "dana@example.com"] } });
  publicRepo(w);
  await file(w, "travel", { folder: "guides", role: "editor" });
  await w.pass();
  await file(w, "travel", { folder: "hb", role: "editor" }, "ana");
  await file(w, "travel", { removeFrom: "guides" });
  assert.equal(w.doc("travel").sync.via, "hb");
  w.push({ "docs/Guides/travel.md": "# Travel, edited on GitHub\n" });
  w.doc("travel").visibility = "private";
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("travel").currentVersion, "v2", "GitHub's edit came in");
  assert.equal(w.files()["docs/Guides/travel.md"], undefined);
  assert.equal(w.commits()[0].message, "Remove docs/Guides/travel.md\n\n- docs/Guides/travel.md: removed (added to Guides by Dana R)", "Dana added it to Guides; Ana never did (ruling R77)");
});

test("who added a listing survives a pass whose commit landed with its answer lost, so the paused folder's step finds it", async () => {
  const w = world();
  await publicTravelInGuides(w);
  // The branch moves, but GitHub's answer never arrives: the records wait on the write-ahead record.
  let lost = false;
  w.tap({
    after: (req) => {
      if (req.method === "PATCH" && !lost) {
        lost = true;
        throw new TypeError("fetch failed", { cause: Object.assign(new Error("other side closed"), { code: "UND_ERR_SOCKET" }) });
      }
    },
  });
  await assert.rejects(w.pass());
  setTransport(w.gh.transport);
  assert.equal(w.files()["docs/Guides/travel.md"], "# Travel\n");
  assert.ok(w.conn().pending, "the write-ahead record stands");
  Object.assign(w.mapping("hb"), { state: "paused", reason: "by-owner" });
  w.doc("travel").visibility = "private";
  w.clock += MIN;
  await w.pass();
  assert.equal(w.item("travel").by, "u-dana", "settled from the write-ahead record, who added it included");
  assert.deepEqual(stateOf(w, "travel").slice(0, 2), ["held", "folder-paused"], "so the paused folder's step finds it");
  Object.assign(w.mapping("hb"), { state: "connected" });
  delete w.mapping("hb").reason;
  w.clock += MIN;
  await w.pass();
  assert.equal(w.commits()[0].message, "Remove docs/Guides/travel.md\n\n- docs/Guides/travel.md: removed (added to Guides by Dana R)");
});

test("a folder paused for its visibility never holds up the rest of the connection, its listing's copy left as it is", async () => {
  // Ben's private Travel is listed in Guides while the repository is private; then the repository turns public, with Ben's notes
  // public and Handbook not, so Handbook pauses for its visibility.
  const w = world({ maps: ["hb", "ben"] });
  await bens(w, "travel");
  await file(w, "travel", { folder: "guides", role: "editor" });
  w.publish("note", "ben-notes", { title: "Note", by: "ben", ...md("# Note\n") });
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], "# Travel\n");
  Object.assign(w.gh.state.repos[7][0], { visibility: "public", private: false });
  Object.assign(w.store.get(CONN), { visibility: "public", private: false });
  Object.assign(w.store.get("folders/ben-notes"), { visibility: "public", reach: [{ folderId: "ben-notes", visibility: "public", expiresAt: null }] });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason], ["paused", "visibility"]);
  // Ben publishes a new note: it goes to GitHub in one loop, whatever waits in Handbook.
  w.publish("note2", "ben-notes", { title: "Note two", by: "ben", ...md("# Note two\n") });
  w.clock += MIN;
  w.gh.requests.length = 0;
  await w.pass();
  assert.equal(w.files()["ben/note-two.md"], "# Note two\n");
  assert.equal(treePosts(w), 1, "one loop, one tree");
  assert.deepEqual(stateOf(w, "note2"), ["synced", undefined, "ben/note-two.md"]);
  assert.equal(w.files()["docs/Guides/travel.md"], "# Travel\n", "Handbook's part of GitHub left as it is");
  assert.deepEqual(stateOf(w, "travel").slice(0, 2), ["held", "folder-paused"]);
  w.clock += MIN;
  w.gh.requests.length = 0;
  await w.pass();
  assert.deepEqual(writesOf(w), [], "and the next pass writes nothing");
});

test("a breaker's answer stands with nothing committed into its paused folder, and the listing waiting there leaves GitHub once it resumes", async () => {
  const w = world({ maps: ["hb", "ben"] });
  const ids = Array.from({ length: 10 }, (_, i) => `f${i}`);
  for (const id of ids) w.publish(id, "hb", { title: id.toUpperCase(), ...md(`# ${id}\n`) });
  await publicTravelInGuides(w);
  await w.pass();
  // Dana's listing moves to Ben's folder, and GitHub removes six of Ana's documents: Handbook pauses, Travel waits with it (R65).
  await file(w, "travel", { folder: "ben-notes", role: "editor" });
  w.push(Object.fromEntries(ids.slice(0, 6).map((id) => [`docs/${id}.md`, null])));
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason], ["paused", "deletes"]);
  const tripped = w.mapping("hb").deletes.tree;
  // Travel turns private: its copy stays in the paused folder, and nothing is committed there (ruling R76).
  w.doc("travel").visibility = "private";
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], "# Travel\n");
  assert.deepEqual(stateOf(w, "travel").slice(0, 2), ["held", "folder-paused"]);
  assert.equal(w.mapping("hb").deletes.tree, tripped, "the folder is as the question was asked about it");
  await w.run(() => manageMapping(ctxOf(w, "ana"), "applyDeletes", "hb"));
  for (let i = 0; i < 3; i++) {
    w.clock += MIN;
    await w.pass();
  }
  assert.equal(w.mapping("hb").state, "connected", "the answer stood");
  assert.deepEqual(ids.slice(0, 6).filter((id) => w.doc(id).trashed), ids.slice(0, 6), "the six GitHub removed went to the Trash");
  assert.equal(w.files()["docs/Guides/travel.md"], undefined, "and Travel left GitHub once Handbook was sent again");
  assert.deepEqual(stateOf(w, "travel").slice(0, 2), ["held", "public-repo"]);
});

test("a listing's removal names who added it to the folder it went from, never whoever lists it now", async () => {
  // Dana adds Travel to Guides; Ana lists it in Ben's notes too; Dana takes hers out, so it syncs from Ana's listing while its record
  // still names Guides. Handbook is paused, Travel turns private, and once Handbook is sent again its copy in Guides goes.
  const w = world({ maps: ["hb", "ben"] });
  await bens(w, "travel", { extra: { visibility: "public", editors: ["ana@example.com", "dana@example.com"] } });
  publicRepo(w);
  const benNotes = w.store.get("folders/ben-notes");
  Object.assign(benNotes, { visibility: "public", reach: [{ folderId: "ben-notes", visibility: "public", expiresAt: null }], editors: ["ana@example.com", "dana@example.com"] });
  for (const key of ["members", "suggesterMembers", "editorMembers"]) benNotes[key] = [...new Set([...benNotes[key], "dana@example.com", "ana@example.com"])].sort();
  await file(w, "travel", { folder: "guides", role: "editor" });
  await w.pass();
  assert.equal(w.item("travel").by, "u-dana", "its record keeps who added it");
  await file(w, "travel", { folder: "ben-notes", role: "editor" }, "ana");
  await file(w, "travel", { removeFrom: "guides" });
  assert.equal(w.doc("travel").sync.via, "ben-notes");
  Object.assign(w.mapping("hb"), { state: "paused", reason: "by-owner" });
  w.doc("travel").visibility = "private";
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], "# Travel\n", "it waits for Handbook");
  Object.assign(w.mapping("hb"), { state: "connected" });
  delete w.mapping("hb").reason;
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], undefined);
  // Dana added it to Guides; Ana listed it in Ben's notes, from which nothing went (ruling R77).
  assert.equal(w.commits()[0].message, "Remove docs/Guides/travel.md\n\n- docs/Guides/travel.md: removed (added to Guides by Dana R)");
});

test("a removal of a document sent from home names no listing, though somebody lists it elsewhere now", async () => {
  const w = world({ maps: ["hb", "ben"] });
  await bens(w, "travel", { extra: { visibility: "public" }, home: "hb" });
  publicRepo(w);
  const benNotes = w.store.get("folders/ben-notes");
  Object.assign(benNotes, { visibility: "public", reach: [{ folderId: "ben-notes", visibility: "public", expiresAt: null }], editors: ["dana@example.com"] });
  for (const key of ["members", "suggesterMembers", "editorMembers"]) benNotes[key] = [...benNotes[key], "dana@example.com"].sort();
  await w.pass();
  assert.equal(w.files()["docs/travel.md"], "# Travel\n");
  assert.equal(w.item("travel").by, undefined, "sent from home, it names no adder");
  // Ben files it outside every tree, Dana lists it in Ben's notes, and it turns private: its copy at home goes.
  w.store.set("folders/bens", folder("bens", "Ben's", null, [], "ben"));
  await file(w, "travel", { folder: "bens" }, "ben");
  await file(w, "travel", { folder: "ben-notes", role: "editor" });
  w.doc("travel").visibility = "private";
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/travel.md"], undefined);
  assert.equal(w.commits()[0].message, "Remove docs/travel.md\n\n- docs/travel.md: removed by someone in Bikeshed", "never Handbook paired with Dana, who never added it there");
});

/** Ben's public document Travel, in Dana's Guides inside public Handbook, on GitHub, and the kicks so far. */
async function publicTravel(w, extra = {}, { homePublic = false } = {}) {
  await bens(w, "travel", { extra: { visibility: homePublic ? "private" : "public", ...extra } });
  publicRepo(w, { alsoHome: homePublic });
  await file(w, "travel", { folder: "guides", role: "editor" });
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], "# Travel\n");
  return kickPaths(w);
}

/** Run every kick since `seen` through a pass, and say whether Travel is still on GitHub. */
async function afterKicks(w, seen) {
  w.handled = new Set(seen);
  w.clock += MIN;
  await w.drain();
  return w.files()["docs/Guides/travel.md"];
}

test("Sam making Travel private while it sits in a public repository kicks the connection it syncs with, and the next pass removes it", async () => {
  const w = world();
  const seen = await publicTravel(w);
  const { setVisibility } = require("../lib/lib/management.js");
  await w.run(() => setVisibility(ctxOf(w, "ben"), "travel", { visibility: "private" }));
  assert.deepEqual(kicksSince(w, seen), [[C, "doc", "travel", "sync.public"]], "one kick, in the write that made it private");
  assert.equal(await afterKicks(w, seen), undefined);
  assert.deepEqual(stateOf(w, "travel").slice(0, 2), ["held", "public-repo"]);
  // A document at home in Handbook asks nothing of the kind: its folder's own check covers it.
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.doc("plan").visibility = "public";
  const before = kickPaths(w);
  await w.run(() => setVisibility(ctxOf(w, "ana"), "plan", { visibility: "private" }));
  assert.deepEqual(kicksSince(w, before), []);
});

test("Travel's expiry applied while it sits in a public repository kicks the connection it syncs with, and the next pass removes it", async () => {
  const w = world();
  const seen = await publicTravel(w, { expiresAt: Timestamp.fromMillis(T0 + 30_000) });
  const { expireDocument } = require("../lib/lib/expire.js");
  w.clock += MIN;
  assert.equal(await w.run(() => expireDocument(w.db, "travel", w.clock)), "expired");
  assert.deepEqual(kicksSince(w, seen), [[C, "doc", "travel", "sync.public"]]);
  assert.equal(await afterKicks(w, seen), undefined);
});

test("Travel's home folder going private while Travel sits in a public repository kicks the connection it syncs with, and the next pass removes it", async () => {
  const w = world();
  const seen = await publicTravel(w, {}, { homePublic: true });
  const { setFolderVisibility } = require("../lib/lib/management.js");
  await w.run(() => setFolderVisibility(ctxOf(w, "ben"), "bens", { visibility: "private" }));
  const fresh = kicksSince(w, seen);
  assert.ok(fresh.length > 0 && fresh.every(([conn, , ref, type]) => conn === C && ref === "bens" && type === "sync.home"), JSON.stringify(fresh));
  assert.equal(await afterKicks(w, seen), undefined);
});

// --- Fix round 3: R61 for a folder's date applied, a lost acknowledgement, and a recompute cut short ------------------

/** Travel at home in Ben's folder, public until `until` only through `through` (Ben's folder or a folder above it), and on GitHub. */
async function publicUntil(w, through, until) {
  const reachOf = (id) => [{ folderId: id, visibility: "public", expiresAt: until }];
  if (through !== "bens") w.store.set(`folders/${through}`, folder(through, "Shelf", null, [], "ben", { visibility: "public", expiresAt: Timestamp.fromMillis(until), reach: reachOf(through) }));
  w.store.set("folders/bens", folder("bens", "Ben's", through === "bens" ? null : through, through === "bens" ? [] : [through], "ben", {
    reach: reachOf(through),
    ...(through === "bens" ? { visibility: "public", expiresAt: Timestamp.fromMillis(until) } : {}),
  }));
  const seen = await publicTravel(w);
  // Its own setting private, so only the folder's reach makes it public.
  w.doc("travel").visibility = "private";
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], "# Travel\n", "public through the folder, it stays");
  void seen;
  return kickPaths(w);
}

for (const [label, through] of [["its home folder's", "bens"], ["a public folder above its home's", "shelf"]]) {
  test(`a placed document leaves a public repository when the hourly job applies ${label} date`, async () => {
    const w = world();
    // The date has passed by the time the job runs, by the clock a recompute reads as well as by the pass's: the world's clock
    // starts two hours back, and the date is a minute ago.
    const now = Date.now();
    w.clock = now - 120 * MIN;
    const seen = await publicUntil(w, through, now - MIN);
    const { expireFolder } = require("../lib/lib/expire.js");
    assert.equal(await w.run(() => expireFolder(w.db, through, now)), "expired");
    const fresh = kicksSince(w, seen);
    assert.deepEqual([...new Set(fresh.map(([conn, source, , type]) => `${conn} ${source} ${type}`))], [`${C} folder sync.home`], "its connection, and only it, is asked");
    assert.equal(await afterKicks(w, seen), undefined, "and the next pass takes it out of the public repository");
    assert.deepEqual(stateOf(w, "travel").slice(0, 2), ["held", "public-repo"]);
  });
}

test("a home folder made private keeps its kick when the transaction's answer is lost and it runs again", async () => {
  const w = world();
  const seen = await publicTravel(w, {}, { homePublic: true });
  /** Every transaction commits, its answer is lost, and it runs again on what it committed. */
  const lossy = (db) => new Proxy(db, {
    get(t, key) {
      if (key === "runTransaction") return async (fn, o) => { await t.runTransaction(fn, o); return t.runTransaction(fn, o); };
      const v = Reflect.get(t, key);
      return typeof v === "function" ? v.bind(t) : v;
    },
  });
  const { setFolderVisibility } = require("../lib/lib/management.js");
  await w.run(() => setFolderVisibility({ ...ctxOf(w, "ben"), db: lossy(w.db) }, "bens", { visibility: "private" }));
  assert.ok(kicksSince(w, seen).some(([conn]) => conn === C), "the run again saw nothing change, and the first run's finding is kept");
  assert.equal(await afterKicks(w, seen), undefined);
});

test("a home folder made private asks for its listed documents before any document's recompute can cut it short", async () => {
  const w = world();
  // A record that is gone sits in Ben's folder ahead of Travel: recomputing it throws.
  w.store.set("folders/bens", folder("bens", "Ben's", null, [], "ben"));
  w.store.set("docs/aa-gone", { docId: "aa-gone", folderId: "bens", ownerUid: "u-ben", ownerEmail: "ben@example.com", purgedAt: at });
  const seen = await publicTravel(w, {}, { homePublic: true });
  const { setFolderVisibility } = require("../lib/lib/management.js");
  await assert.rejects(w.run(() => setFolderVisibility(ctxOf(w, "ben"), "bens", { visibility: "private" })), /no longer exists/);
  assert.ok(kicksSince(w, seen).some(([conn]) => conn === C), "Travel's connection was asked before the cascade stopped");
  assert.equal(await afterKicks(w, seen), undefined);
});

// --- .bikeshedignore -----------------------------------------------------------------------

/** The branch as a pass of its own reads it, beneath `paths`, with the GitHub requests it made. `p` is the pass, when a test keeps one. */
async function readOf(w, paths, p = { db: w.db, connId: C, now: () => w.clock }) {
  const { readBranch } = require("../lib/lib/github/send.js");
  const { installationApi } = require("../lib/lib/github/client.js");
  const before = w.gh.requests.length;
  const read = await w.run(() => readBranch({ p, conn: { ...w.conn() }, hooks: { refreshRoots: async () => {}, settleMapping: async () => {}, past: () => false } }, installationApi(7, 101), paths));
  const asked = w.gh.requests.slice(before).filter((r) => r.method === "GET");
  return { read, trees: asked.filter((r) => r.path.includes("/git/trees/")).map((r) => r.path.replace(/^.*\/git\/trees\//, "")), blobs: asked.filter((r) => r.path.includes("/git/blobs/")).length };
}

test("the root's .bikeshedignore is taken from the root's own listing the walk reads anyway, once a pass by its SHA; none ignores nothing", async () => {
  const w = world();
  w.push({ "docs/a.md": "# A\n" });
  // None: nothing is left alone, and nothing is read but the walk.
  let got = await readOf(w, ["docs"]);
  assert.equal(got.read.ignored("docs/a.md", false), false);
  assert.equal(got.read.ignored("docs/drafts", true), false);
  assert.equal(got.blobs, 0);
  const walk = got.trees;
  assert.equal(walk.filter((t) => !t.endsWith("?recursive=1")).length, 1, "the root's plain listing, which the walk to docs reads");

  w.push({ ".bikeshedignore": "# kept on GitHub's side\ndrafts/\n" });
  const p = { db: w.db, connId: C, now: () => w.clock };
  got = await readOf(w, ["docs"], p);
  assert.deepEqual(got.trees.map((t) => t.endsWith("?recursive=1")), walk.map((t) => t.endsWith("?recursive=1")), "no listing beyond the walk's");
  assert.equal(got.blobs, 1, "the file's bytes, once");
  assert.equal(got.read.ignored("docs/drafts/x.md", false), true, "beneath a directory it matches");
  assert.equal(got.read.ignored("docs/drafts", true), true);
  assert.equal(got.read.ignored("docs/a.md", false), false);
  // Asked again in the same pass, at the same SHA: its bytes aren't.
  got = await readOf(w, ["docs"], p);
  assert.equal(got.blobs, 0, "once a pass by its SHA");
  assert.equal(got.read.ignored("docs/drafts/x.md", false), true);
  // A new pass reads it again.
  got = await readOf(w, ["docs"]);
  assert.equal(got.blobs, 1);

  // A mapping at the root reads the root whole, the file with it, and no plain listing.
  got = await readOf(w, [""]);
  assert.deepEqual(got.trees.map((t) => t.endsWith("?recursive=1")), [true]);
  assert.equal(got.read.ignored("docs/drafts/x.md", false), true);
});

test("a .bikeshedignore that is a link or a submodule ignores nothing, as git doesn't follow one", async () => {
  for (const entry of [{ mode: "120000", type: "blob" }, { mode: "160000", type: "commit" }]) {
    const w = world();
    w.push({ "docs/drafts/x.md": "# X\n" });
    const tree = w.gh.state.trees[`101:${w.head().tree}`].tree;
    tree.push({ path: ".bikeshedignore", sha: gitSha("drafts/\n"), size: 8, ...entry });
    w.gh.state.blobs[`101:${gitSha("drafts/\n")}`] = Buffer.from("drafts/\n").toString("base64");
    const got = await readOf(w, ["docs"]);
    assert.equal(got.read.ignored("docs/drafts/x.md", false), false, entry.mode);
    assert.equal(got.blobs, 0, entry.mode);
  }
});

test("a Bikeshed document at an ignored path is refused ignored and nothing is written", async () => {
  const w = world();
  fiveDocs(w);
  w.push({ ".bikeshedignore": "Guides/\n" });
  await w.pass();
  assert.deepEqual(Object.keys(w.files()).sort(), [".bikeshedignore", "README.md", "docs/plan.md", "docs/welcome.md"], "only what lies outside Guides goes");
  assert.equal(w.commits()[0].message.split("\n")[0], "Update 2 files in docs");
  const paths = { setup: "docs/Guides/setup.md", deploy: "docs/Guides/deploy.html", notes: "docs/Guides/notes.md" };
  for (const [id, path] of Object.entries(paths)) {
    assert.deepEqual(stateOf(w, id), ["refused", "ignored", path], id);
    assert.equal(w.item(id), undefined, `${id}: nothing agreed for it`);
  }
  assert.deepEqual(
    w.mapping("hb").attention.map((a) => [a.docId, a.state, a.reason, a.path]).sort(),
    Object.entries(paths).map(([id, path]) => [id, "refused", "ignored", path]).sort(),
  );
  // A second pass sends nothing.
  const head = w.head().sha;
  w.clock += MIN;
  await w.pass();
  assert.equal(w.head().sha, head);
});

test("an ignore file over 1 MiB pauses the connection ignore-too-large, and making it smaller clears the pause", async () => {
  const w = world();
  fiveDocs(w);
  await w.pass();
  const records = () => JSON.stringify(w.items().sort().map((p) => w.store.get(p)));
  const statuses = () => JSON.stringify(FIVE_IDS.map((id) => w.doc(id).sync));
  const [hadRecords, hadStatuses, sent] = [records(), statuses(), gitWrites(w)];
  /** A file of exactly `n` bytes: one comment, which leaves nothing alone. */
  const ofBytes = (n) => `#${"x".repeat(n - 2)}\n`;
  w.push({ ".bikeshedignore": ofBytes(1_048_577) });
  w.publish("plan", "hb", md("# Plan 2\n"));
  w.clock += MIN;
  const lines = await logs(() => w.kick("webhook", "101", "push"));
  assert.equal(w.conn().state, "paused");
  assert.equal(w.conn().reason, "ignore-too-large");
  assert.equal(w.conn().triedAt.toMillis(), w.clock);
  assert.ok(lines.warn.includes(`[github] outbound paused: ${C} ignore-too-large`), lines.warn.join("\n"));
  assert.deepEqual(w.store.get("folders/hb").sync, ROOT("hb", "docs", "paused", { reason: "ignore-too-large", visibility: "private" }));
  assert.equal(gitWrites(w), sent, "nothing sent");
  assert.equal(records(), hadRecords, "every record as it was");
  assert.equal(statuses(), hadStatuses, "every status as it was");
  assert.equal(w.asked("GET", "/git/blobs/").length, 0, "too large by the size GitHub lists: its bytes are never read");
  const resume = await w.op({ op: "resume", folderId: "hb" });
  assert.deepEqual(resume.body, { error: "This folder's sync is paused by Bikeshed. Choose Sync now once its cause is put right.", reason: "ignore-too-large" });
  // Any kick reads it again: a person's edit here, the file still too large.
  w.clock += MIN;
  await w.kick();
  assert.equal(w.conn().reason, "ignore-too-large");
  assert.equal(w.conn().triedAt.toMillis(), w.clock);
  // Listed as small, served larger: the read's cap pauses it all the same.
  w.push({ ".bikeshedignore": ofBytes(1_048_600) }, { sizes: { ".bikeshedignore": 100 } });
  w.clock += MIN;
  await w.kick("webhook", "101", "push");
  assert.equal(w.conn().reason, "ignore-too-large");
  assert.equal(w.asked("GET", "/git/blobs/").length >= 1, true, "read, and refused past its cap");
  assert.equal(w.files()["docs/plan.md"], "# Plan\n");
  // Made smaller, exactly 1 MiB, on GitHub: its push clears the pause, as soon as the branch is read whole with it, whatever else the
  // cycle meets: here the repository turns public before the branch moves.
  w.push({ ".bikeshedignore": ofBytes(1_048_576) });
  w.tap({ before: (req, path) => { if (req.method === "POST" && path.endsWith("/git/commits")) Object.assign(w.gh.state.repos[7][0], { visibility: "public", private: false }); } });
  w.clock += MIN;
  await w.kick("webhook", "101", "push");
  assert.equal(w.conn().state, "active");
  assert.equal(w.conn().reason, undefined);
  assert.equal(w.conn().triedAt, undefined);
  assert.equal(w.mapping("hb").reason, "visibility", "only the folder that isn't public waits");
  assert.equal(w.files()["docs/plan.md"], "# Plan\n");
  // Private again: the change goes.
  w.tap({});
  Object.assign(w.gh.state.repos[7][0], { visibility: "private", private: true });
  w.clock += MIN;
  await w.kick("op", "101", "syncNow");
  assert.equal(w.store.get("folders/hb").sync.state, "connected");
  assert.equal(w.files()["docs/plan.md"], "# Plan 2\n");
});

/** A .bikeshedignore within 1 MiB that costs more to match than a reading may, once a name of many of the same character is asked of it. */
const COSTLY = `*${"a".repeat(120)}b*\n`.repeat(8_400);
const LONG_NAME = "a".repeat(235);

test("an ignore file that costs too much to match pauses the connection ignore-too-large before anything is written, removing nothing either way, and a simpler one clears it", async () => {
  const w = world();
  fiveDocs(w);
  await w.pass();
  const state = () => JSON.stringify([...w.store.entries()].filter(([p]) => /^(docs|folders\/(?!hb$))/.test(p) || p.includes("/items/")).sort());
  // In one push: the file, a page that would come in, an edit and a removal that would come home. And a change here that would go.
  w.push({ ".bikeshedignore": COSTLY, ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`docs/${i}${LONG_NAME}.md`, "# New\n"])), "docs/welcome.md": "# Welcome, edited on GitHub\n", "docs/Guides/notes.md": null });
  w.publish("plan", "hb", md("# Plan 2\n"));
  const [had, sent] = [state(), gitWrites(w)];
  w.clock += MIN;
  const lines = await logs(() => w.kick("webhook", "101", "push"));
  assert.deepEqual([w.conn().state, w.conn().reason], ["paused", "ignore-too-large"]);
  assert.ok(lines.warn.includes(`[github] outbound paused: ${C} ignore-too-large`), lines.warn.join("\n"));
  assert.deepEqual(w.store.get("folders/hb").sync, ROOT("hb", "docs", "paused", { reason: "ignore-too-large", visibility: "private" }));
  assert.equal(gitWrites(w), sent, "nothing sent");
  assert.equal(state(), had, "no document made, changed or put in the Trash, and every record as it was");
  // The same file and the same tree: the same answer.
  w.clock += MIN;
  await w.kick("op", "101", "syncNow");
  assert.equal(w.conn().reason, "ignore-too-large");
  assert.equal(state(), had);
  w.push({ ".bikeshedignore": `*${"a".repeat(120)}*\n` });
  w.clock += MIN;
  await w.kick("webhook", "101", "push");
  assert.deepEqual([w.conn().state, w.conn().reason], ["active", undefined]);
  assert.equal(w.files()["docs/plan.md"], "# Plan 2\n", "what waited goes");
});

test("a path nobody knew of when the branch was read, costing too much to match, pauses the send before any commit", async () => {
  const w = world();
  fiveDocs(w);
  await w.pass();
  w.push({ ".bikeshedignore": COSTLY });
  // The names in GitHub's tree cost little. A new document's files aren't there yet.
  w.publish("guide", "hb", { title: "Guide", format: "markdown", entry: "index.html", sourceEntry: "index.md", files: { "index.md": "# Guide\n", "index.html": "<h1>Guide</h1>", [`${LONG_NAME}.png`]: "PNG" } });
  const sent = gitWrites(w);
  w.clock += MIN;
  await w.kick("webhook", "101", "push");
  assert.deepEqual([w.conn().state, w.conn().reason], ["paused", "ignore-too-large"]);
  assert.equal(gitWrites(w), sent, "nothing sent");
  assert.equal(w.item("guide"), undefined, "and nothing agreed");
});

test("a read of the same tree later in a pass pauses too, whatever paths it is of, once one ran out of its budget", async () => {
  const w = world();
  w.push({ ".bikeshedignore": COSTLY, [`docs/${LONG_NAME}.md`]: "# A\n", [`docs/b${LONG_NAME}.md`]: "# B\n", [`docs/c${LONG_NAME}.md`]: "# C\n", "other/a.md": "# A\n" });
  const p = { db: w.db, connId: C, now: () => w.clock };
  const paused = (e) => e.name === "Paused" && e.reason === "ignore-too-large";
  await assert.rejects(readOf(w, ["docs"], p), paused);
  await assert.rejects(readOf(w, ["other"], p), paused, "never read whole by the send after ingest couldn't");
  assert.equal((await readOf(w, ["other"])).read.ignored("other/a.md", false), false, "a pass of its own reads that part");
});

test("what .bikeshedignore matches is refused ignored, a refusal for anything else giving way, but never one a public repository may not hold, nor one waiting for a paused folder; one moved out of what it matches goes, letting go of what it matches (ruling 4b-R14); one holding a file it matches leaves that file out (ruling 4b-R15)", () => {
  const { leftAlone } = require("../lib/lib/github/send.js");
  const { parseIgnore, ignoring } = require("../lib/lib/github/ignore.js");
  const ignored = ignoring(parseIgnore("drafts/\n"));
  const rec = (path, paths = [path]) => ({ root: "hb", path, paths: Object.fromEntries(paths.map((p) => [p, "1".repeat(40)])), version: "v1" });
  const live = (docId, files, extra = {}) => ({ docId, root: "hb", state: "live", layout: { paths: files.map((repoPath) => ({ repoPath, gitSha: "2".repeat(40) })) }, path: files[0], version: "v2", ...extra });
  const items = [
    live("going-there", ["docs/drafts/a.md"], { partial: { reason: "too-large", files: ["docs/drafts/a.png"] } }),
    live("coming-out", ["docs/a.md"]),
    live("credential", ["docs/b.md"], { refuse: { reason: "credential", detail: "docs/b.md" } }),
    live("credential-there", ["docs/drafts/b.md"], { refuse: { reason: "credential", detail: "docs/drafts/b.md" } }),
    { ...live("picture", ["docs/guide/index.md", "docs/guide/drafts/x.png"]), path: "docs/guide" },
    { docId: "trashed", root: "hb", state: "gone", path: "docs/drafts/c.md", version: null },
    { docId: "withheld", root: "hb", state: "gone", path: "docs/drafts/d.md", version: null, withheld: { reason: "public-repo" } },
    { docId: "waiting", root: "hb", state: "gone", path: "docs/drafts/e.md", version: null, hold: { reason: "folder-paused", detail: ["docs"] } },
    live("moved", ["docs/f.md"], { movedTo: ["docs/drafts/f.md"] }),
    { ...live("agents-there", ["docs/g2/index.md", "docs/g2/drafts/AGENTS.md"], { refuse: { reason: "credential", detail: "docs/g2/drafts/AGENTS.md" } }), path: "docs/g2" },
    { ...live("nothing-left", ["docs/g3/drafts/index.md"]), path: "docs/g3" },
    { ...live("two-credentials", ["docs/g4/index.md", "docs/g4/drafts/AGENTS.md", "docs/g4/CLAUDE.md"], { refuse: { reason: "credential", detail: "docs/g4/drafts/AGENTS.md" } }), path: "docs/g4" },
  ];
  const records = new Map([
    ["coming-out", rec("docs/drafts/a.md")],
    ["trashed", rec("docs/drafts/c.md")],
    ["withheld", rec("docs/drafts/d.md")],
    ["waiting", rec("docs/drafts/e.md")],
    ["moved", rec("docs/f.md")],
  ]);
  const laid = new Map([["two-credentials", { page: "docs/g4/index.md", credentials: ["docs/g4/drafts/AGENTS.md", "docs/g4/CLAUDE.md"] }]]);
  const left = leftAlone(items, records, ignored, laid);
  const out = Object.fromEntries(left.items.map((it) => [it.docId, it]));
  for (const id of ["going-there", "credential-there", "trashed"]) {
    assert.deepEqual(out[id].refuse, { reason: "ignored" }, id);
    assert.equal(out[id].partial, undefined, id);
  }
  // Only a file of it matches: that file is left out of what it sends, and it reads partial, naming it (ruling 4b-R15).
  assert.equal(out.picture.refuse, undefined);
  assert.deepEqual(out.picture.layout.paths.map((f) => f.repoPath), ["docs/guide/index.md"]);
  assert.deepEqual(out.picture.partial, { reason: "ignored", files: ["docs/guide/drafts/x.png"] });
  // A credential found only in a file it leaves out refuses nothing: that file doesn't go.
  assert.equal(out["agents-there"].refuse, undefined);
  assert.deepEqual(out["agents-there"].partial, { reason: "ignored", files: ["docs/g2/drafts/AGENTS.md"] });
  // Another file still going holds one too: refused for that one.
  assert.deepEqual(out["two-credentials"].refuse, { reason: "credential", detail: "docs/g4/CLAUDE.md" });
  // Nothing left to send once what it matches is left out: refused whole.
  assert.deepEqual(out["nothing-left"].refuse, { reason: "ignored" });
  assert.deepEqual(out.credential.refuse, { reason: "credential", detail: "docs/b.md" }, "outside what it matches, as it was");
  assert.equal(out.withheld.refuse, undefined, "a document a public repository may not hold leaves it whatever else would keep it");
  assert.equal(out.waiting.refuse, undefined, "one waiting for a paused folder stays as it was");
  // Moved out of what it matches: it goes, and the plan weighs it against a record that names nothing there, so nothing there is deleted.
  assert.equal(out["coming-out"].refuse, undefined);
  assert.deepEqual(left.records["coming-out"], { paths: {}, version: "v1" });
  // GitHub's place for it matches: it goes from where it is, and that place is no file of its record's.
  assert.equal(out.moved.refuse, undefined);
  assert.equal(out.moved.movedTo, undefined);
  // Records it refuses, or no item names, go to the plan as they are.
  assert.deepEqual(left.records.trashed, { paths: { "docs/drafts/c.md": "1".repeat(40) }, version: "v1" });
  assert.deepEqual(left.records.waiting, { paths: { "docs/drafts/e.md": "1".repeat(40) }, version: "v1" });
});

test("reading the branch whole, its .bikeshedignore within the limit, ends an ignore-too-large pause before anything is sent; still too large, the read throws and the pause stays", async () => {
  const { readBranch } = require("../lib/lib/github/send.js");
  const { installationApi } = require("../lib/lib/github/client.js");
  const w = world();
  Object.assign(w.store.get(CONN), { state: "paused", reason: "ignore-too-large", triedAt: at, lease: { holder: "h", run: "r", until: Timestamp.fromMillis(w.clock + MIN) } });
  let refreshed = 0;
  const read = () =>
    w.run(() =>
      readBranch(
        { p: { db: w.db, connId: C, now: () => w.clock, holder: "h", run: "r" }, conn: { ...w.conn() }, hooks: { refreshRoots: async () => { refreshed += 1; }, settleMapping: async () => {}, past: () => false } },
        installationApi(7, 101),
        ["docs"],
      ));
  w.push({ ".bikeshedignore": `#${"x".repeat(1_048_576)}\n`, "docs/a.md": "# A\n" });
  await assert.rejects(read(), (e) => e.name === "Paused" && e.reason === "ignore-too-large");
  assert.deepEqual([w.conn().state, w.conn().reason, refreshed], ["paused", "ignore-too-large", 0]);
  w.push({ ".bikeshedignore": "drafts/\n" });
  const got = await read();
  assert.equal(got.ignored("docs/drafts/x.md", false), true);
  assert.deepEqual([w.conn().state, w.conn().reason, w.conn().triedAt, refreshed], ["active", undefined, undefined, 1]);
});

test("a credential in a file Bikeshed would send refuses the document, though another file holding one is left out by .bikeshedignore", async () => {
  const w = world();
  w.push({ ".bikeshedignore": "AGENTS.md\n" });
  const key = () => ["gh", "p_", randomBytes(18).toString("hex")].join("");
  const [first, second] = [key(), key()];
  w.publish("g", "hb", { title: "G", files: { "index.md": "# G\n", "index.html": "<p>G</p>", "AGENTS.md": `key ${first}\n`, "CLAUDE.md": `key ${second}\n` }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  const head = w.head().sha;
  w.clock += MIN;
  await w.pass();
  assert.equal(w.head().sha, head, "nothing written to GitHub");
  assert.deepEqual(Object.keys(w.files()).filter((p) => p.startsWith("docs/g/")), []);
  assert.deepEqual(stateOf(w, "g"), ["refused", "credential", "docs/g"]);
  assert.deepEqual(w.doc("g").sync.detail, ["docs/g/CLAUDE.md"], "naming the file that would have gone");
});

test("a document sent in part for a file too large names only that file, and a file .bikeshedignore matches stays out of GitHub without being named under those words", async () => {
  const w = world();
  w.push({ ".bikeshedignore": "*.psd\n" });
  w.publish("film", "hb", { title: "Film", files: { "index.md": "# Film\n", "index.html": "<p>Film</p>", "video.mp4": "not really a film", "art.psd": "PSD" }, format: "markdown", entry: "index.html", sourceEntry: "index.md", sizes: { "video.mp4": 150 * 1024 * 1024 } });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/film/index.md"], "# Film\n", "the rest goes");
  assert.equal(w.files()["docs/film/art.psd"], undefined);
  assert.equal(w.files()["docs/film/video.mp4"], undefined);
  assert.deepEqual(stateOf(w, "film"), ["partial", "too-large", "docs/film"]);
  assert.deepEqual(w.doc("film").sync.detail, ["docs/film/video.mp4"], "the too-large file alone");
  assert.deepEqual(w.mapping("hb").attention[0].detail, ["docs/film/video.mp4"]);
});

test("a film .bikeshedignore leaves out that Bikeshed makes too large to sync keeps its agreed record, so GitHub's change to it waits once the line goes (ruling 4b-R52)", async () => {
  const film = (bytes) => ({ title: "Film", files: { "index.md": "# Film\n", "index.html": "<p>Film</p>", "video.mp4": bytes }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  const w = world();
  w.publish("film", "hb", film("FILM"));
  await w.pass();
  const agreed = w.item("film").paths["docs/film/video.mp4"];
  assert.equal(agreed, gitSha("FILM"));
  w.push({ ".bikeshedignore": "*.mp4\n" });
  w.publish("film", "hb", { ...film("FILM, longer here"), sizes: { "video.mp4": 150 * 1024 * 1024 } });
  w.clock += MIN;
  await w.pass();
  // Held in the version but sent by nobody, it is still what both sides last agreed there.
  assert.equal(w.item("film").paths["docs/film/video.mp4"], agreed, "its record keeps the film's agreed hash");
  w.push({ "docs/film/video.mp4": "FILM, cut on GitHub" });
  w.clock += MIN;
  await w.pass();
  w.push({ ".bikeshedignore": null });
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.pass();
  }
  assert.equal(storedAt(w, "film", "video.mp4")?.toString("utf8"), "FILM, longer here", "Bikeshed's film is never replaced");
  assert.deepEqual(stateOf(w, "film").slice(0, 2), ["held", "changed-on-github"]);
});

// --- A loose page's shown files, both ways (lib/github/shown.ts) ------------------------------------

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0xff, 0xfe]);
const PNG2 = Buffer.concat([PNG, Buffer.from("two")]);
const PNG3 = Buffer.concat([PNG, Buffer.from("three")]);
/** Two pages that show one picture, as GitHub has them: alpha first by path, so alpha writes it. */
const SHARED = { "docs/alpha.md": "# Alpha\n\n![Map](img/map.png)\n", "docs/beta.md": "# Beta\n\n![Map](img/map.png)\n", "docs/img/map.png": PNG };
/** A loose page's Markdown version as Bikeshed publishes one: its page, its rendering, and the files beside it. */
const loosePage = (text, beside = {}) => ({ files: { "index.md": text, "index.html": `<p>${text}</p>`, ...beside }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
/** A version's file as it was stored. */
const storedAt = (w, id, rel) => {
  const ver = w.store.get(`docs/${id}/versions/${w.doc(id).currentVersion}`);
  const i = ver.files.indexOf(rel);
  return i === -1 ? undefined : w.bucket.objects.get(`docs/${id}/blobs/${ver.hashes[i]}`);
};
/** The branch's file at a path, as bytes. */
const onGithub = (w, path) => {
  const e = w.gh.state.trees[`101:${w.head().tree}`].tree.find((x) => x.path === path);
  return e ? Buffer.from(w.gh.state.blobs[`101:${e.sha}`], "base64") : undefined;
};
const bikeshedState = (w) => JSON.stringify([...w.store.entries()].filter(([p]) => !p.startsWith("githubKicks/") && p !== CONN).sort());
/** The pass after: no commit, and nothing changed in Bikeshed. */
async function sendsNothing(w, label = "the next pass writes nothing") {
  const head = w.head().sha;
  const was = bikeshedState(w);
  w.clock += MIN;
  await w.pass();
  assert.equal(w.head().sha, head, `${label}: no commit`);
  assert.equal(bikeshedState(w), was, `${label}: nothing changed in Bikeshed`);
}
/** Two pages that came from GitHub showing one picture. */
async function sharedWorld() {
  const w = world();
  w.push(SHARED);
  await w.pass();
  assert.deepEqual(w.item("beta").shown.copies, { "docs/img/map.png": gitSha(PNG) });
  return w;
}

test("Review Focus 3: the writer's Bikeshed change to it is committed once, and the other page follows on the next pass", async () => {
  const w = await sharedWorld();
  const commits = w.commits().length;
  w.publish("alpha", "hb", loosePage(SHARED["docs/alpha.md"], { "img/map.png": PNG2 }));
  w.clock += MIN;
  await w.pass();
  assert.equal(w.commits().length, commits + 1, "one commit");
  assert.equal(w.commits()[0].message, "Update docs/img/map.png\n\n- docs/alpha.md: updated by Ana K", "the file that changed, sent for the page that writes it");
  assert.deepEqual(onGithub(w, "docs/img/map.png"), PNG2);
  assert.equal(w.item("alpha").paths["docs/img/map.png"], gitSha(PNG2));
  assert.equal(w.doc("beta").currentVersion, "v1", "the other page follows GitHub, which it reads on the next pass");
  w.clock += MIN;
  await w.pass();
  assert.equal(w.commits().length, commits + 1, "and nothing more is committed");
  assert.equal(w.doc("beta").currentVersion, "v2");
  assert.deepEqual(storedAt(w, "beta", "img/map.png"), PNG2, "the other page follows");
  assert.deepEqual(w.item("beta").shown.copies, { "docs/img/map.png": gitSha(PNG2) });
  for (const id of ["alpha", "beta"]) assert.deepEqual(stateOf(w, id), ["synced", undefined, `docs/${id}.md`], id);
  await sendsNothing(w);
});

test("Review Focus 3: a copy changed in Bikeshed is not committed: its page reads partial shared-file, and GitHub then changing the file holds it changed-on-github", async () => {
  const w = await sharedWorld();
  const commits = w.commits().length;
  w.publish("beta", "hb", loosePage(SHARED["docs/beta.md"], { "img/map.png": PNG2 }));
  w.clock += MIN;
  await w.pass();
  assert.equal(w.commits().length, commits, "nothing committed");
  assert.deepEqual(onGithub(w, "docs/img/map.png"), PNG);
  assert.deepEqual(stateOf(w, "beta"), ["partial", "shared-file", "docs/beta.md"]);
  assert.deepEqual(w.doc("beta").sync.detail, ["docs/img/map.png"], "naming the file");
  assert.deepEqual(stateOf(w, "alpha"), ["synced", undefined, "docs/alpha.md"]);
  assert.deepEqual(w.mapping("hb").attention, [{ docId: "beta", state: "partial", reason: "shared-file", path: "docs/beta.md", detail: ["docs/img/map.png"] }]);
  assert.deepEqual(w.item("beta").shown.copies, { "docs/img/map.png": gitSha(PNG) }, "its copy still agrees what GitHub has");
  await sendsNothing(w, "a pass with nothing new keeps saying so");
  // GitHub changes it too: the writer follows GitHub, and the copy waits, changed on both sides.
  w.push({ "docs/img/map.png": PNG3 });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.commits().length, commits + 1, "only GitHub's own push");
  assert.deepEqual(storedAt(w, "alpha", "img/map.png"), PNG3, "the writer takes GitHub's change");
  assert.deepEqual(storedAt(w, "beta", "img/map.png"), PNG2, "Bikeshed's change to the copy stays");
  assert.deepEqual(stateOf(w, "beta"), ["held", "changed-on-github", "docs/beta.md"]);
  assert.deepEqual(w.doc("beta").sync.detail, ["docs/img/map.png"]);
  assert.deepEqual(w.doc("beta").sync.there, ["docs/beta.md", "docs/img/map.png"], "where GitHub has it: its page, and the copy GitHub changed");
  assert.deepEqual(onGithub(w, "docs/img/map.png"), PNG3, "nothing on GitHub is overwritten");
});

test("a copy Bikeshed made too large to sync, which no hash can compare, reads partial shared-file, and waits as changed on both sides once GitHub changes it (ruling 4b-R52)", async () => {
  const w = await sharedWorld();
  const huge = Buffer.concat([PNG, Buffer.from("huge here")]);
  w.publish("beta", "hb", { ...loosePage(SHARED["docs/beta.md"], { "img/map.png": huge }), sizes: { "img/map.png": 150 * 1024 * 1024 } });
  w.clock += MIN;
  await w.pass();
  // GitHub still has the agreed bytes, and Bikeshed holds something GitHub can't: its change stays in Bikeshed, and says so.
  assert.deepEqual(stateOf(w, "beta"), ["partial", "shared-file", "docs/beta.md"]);
  assert.deepEqual(w.doc("beta").sync.detail, ["docs/img/map.png"]);
  w.push({ "docs/img/map.png": PNG3 });
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.pass();
  }
  assert.deepEqual(storedAt(w, "beta", "img/map.png"), huge, "Bikeshed's change to the copy stays");
  assert.deepEqual(stateOf(w, "beta"), ["held", "changed-on-github", "docs/beta.md"]);
  assert.deepEqual(onGithub(w, "docs/img/map.png"), PNG3, "nothing on GitHub is overwritten");
});

test("Review Focus 3: trashing the writer removes only its page from GitHub, and the next pass makes the other page the writer from its copy's agreed hash, with no commit", async () => {
  const w = await sharedWorld();
  const commits = w.commits().length;
  w.doc("alpha").trashed = { at, by: "u-ana", batch: "b1" };
  w.clock += MIN;
  await w.pass();
  assert.equal(w.commits().length, commits + 1);
  assert.equal(w.commits()[0].message, "Remove docs/alpha.md\n\n- docs/alpha.md: removed by Ana K");
  assert.equal(onGithub(w, "docs/alpha.md"), undefined, "its page is gone");
  assert.deepEqual(onGithub(w, "docs/img/map.png"), PNG, "never the picture another page shows");
  assert.equal(w.item("alpha"), undefined, "its record lets go of it");
  assert.deepEqual(w.item("beta").shown.copies, { "docs/img/map.png": gitSha(PNG) }, "the other page holds its copy until the next pass");
  w.clock += MIN;
  await w.pass();
  assert.equal(w.commits().length, commits + 1, "no commit");
  assert.deepEqual(w.item("beta").paths, { "docs/beta.md": gitSha(SHARED["docs/beta.md"]), "docs/img/map.png": gitSha(PNG) }, "it writes it now, from its copy's agreed hash");
  assert.deepEqual(w.item("beta").shown, { base: "docs", copies: {} });
  assert.deepEqual(stateOf(w, "beta"), ["synced", undefined, "docs/beta.md"]);
  await sendsNothing(w);
});

test("a copy changed in Bikeshed before the hand-over is committed after it, and nothing on GitHub is overwritten", async () => {
  for (const githubChanges of [false, true]) {
    const label = githubChanges ? "GitHub changed it meanwhile" : "GitHub left it";
    const w = await sharedWorld();
    w.publish("beta", "hb", loosePage(SHARED["docs/beta.md"], { "img/map.png": PNG2 }));
    w.clock += MIN;
    await w.pass();
    assert.deepEqual(stateOf(w, "beta")[1], "shared-file", label);
    w.doc("alpha").trashed = { at, by: "u-ana", batch: "b1" };
    w.clock += MIN;
    await w.pass();
    if (githubChanges) w.push({ "docs/img/map.png": PNG3 });
    const commits = w.commits().length;
    w.clock += MIN;
    await w.pass();
    if (githubChanges) {
      assert.equal(w.commits().length, commits, `${label}: nothing committed`);
      assert.deepEqual(onGithub(w, "docs/img/map.png"), PNG3, `${label}: GitHub's change stands`);
      assert.deepEqual(stateOf(w, "beta"), ["held", "changed-on-github", "docs/beta.md"], label);
    } else {
      assert.equal(w.commits().length, commits + 1, `${label}: its change is committed`);
      assert.equal(w.commits()[0].message, "Update docs/img/map.png\n\n- docs/beta.md: updated by Ana K");
      assert.deepEqual(onGithub(w, "docs/img/map.png"), PNG2, label);
      assert.deepEqual(stateOf(w, "beta"), ["synced", undefined, "docs/beta.md"], label);
      await sendsNothing(w);
    }
  }
});

test("a copy .bikeshedignore leaves out leaves its page partial ignored, naming it, as it leaves the page that writes it, whatever Bikeshed does to it (ruling 4b-R15)", async () => {
  const w = await sharedWorld();
  w.push({ ".bikeshedignore": "/docs/img/map.png\n" });
  w.clock += MIN;
  await w.pass();
  for (const id of ["alpha", "beta"]) assert.deepEqual([...stateOf(w, id), w.doc(id).sync.detail], ["partial", "ignored", `docs/${id}.md`, ["docs/img/map.png"]], id);
  // Bikeshed changes beta's copy: it stays as it is on each side, and beta still says why.
  w.publish("beta", "hb", loosePage(SHARED["docs/beta.md"], { "img/map.png": PNG2 }));
  const commits = w.commits().length;
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([...stateOf(w, "beta"), w.doc("beta").sync.detail], ["partial", "ignored", "docs/beta.md", ["docs/img/map.png"]]);
  assert.equal(w.commits().length, commits, "nothing committed");
  assert.deepEqual(onGithub(w, "docs/img/map.png"), PNG);
  await sendsNothing(w);
});

test("Put them back puts two pages that show one picture back as they were: the one that wrote it writes it, the other keeps its copy", async () => {
  // GitHub removes the folder: both pages and the picture. Put back lets every record go of its files, the writer's included, so
  // the send adds them again; meanwhile no page takes the picture over, as if its writer had gone.
  const w = await sharedWorld();
  w.push({ "docs/alpha.md": null, "docs/beta.md": null, "docs/img/map.png": null });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason], ["paused", "path-gone"]);
  for (let i = 0; i < 3 && w.mapping("hb").state === "paused"; i++) {
    assert.equal((await w.op({ op: "putBack", folderId: "hb" })).status, 200);
    await w.drain();
    w.clock += MIN;
    await w.pass();
  }
  assert.equal(w.mapping("hb").state, "connected");
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([stateOf(w, "alpha"), stateOf(w, "beta")], [["synced", undefined, "docs/alpha.md"], ["synced", undefined, "docs/beta.md"]]);
  assert.deepEqual(w.item("alpha").paths, { "docs/alpha.md": gitSha(SHARED["docs/alpha.md"]), "docs/img/map.png": gitSha(PNG) }, "alpha writes it again");
  assert.deepEqual([w.item("beta").paths, w.item("beta").shown.copies], [{ "docs/beta.md": gitSha(SHARED["docs/beta.md"]) }, { "docs/img/map.png": gitSha(PNG) }], "and beta keeps its copy");
  assert.deepEqual(onGithub(w, "docs/img/map.png"), PNG);
  await sendsNothing(w);
});

test("a page Put back let go of keeps its claim on what it writes: one that comes in meanwhile showing it holds a copy (ruling 4b-R46)", async () => {
  const w = world();
  w.push({ "docs/travel.md": "# Travel\n\n![Map](img/map.png)\n", "docs/img/map.png": PNG, "docs/other.md": "# Other\n" });
  await w.pass();
  // GitHub removes both pages, the picture staying, and adds a page that shows it: the folder pauses for the removals.
  w.push({ "docs/travel.md": null, "docs/other.md": null, "docs/later.md": "# Later\n\n![Map](img/map.png)\n" });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason], ["paused", "deletes"]);
  for (let i = 0; i < 3 && w.mapping("hb").state === "paused"; i++) {
    assert.equal((await w.op({ op: "putBack", folderId: "hb" })).status, 200);
    await w.drain();
    w.clock += MIN;
    await w.pass();
  }
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([stateOf(w, "travel"), stateOf(w, "later")], [["synced", undefined, "docs/travel.md"], ["synced", undefined, "docs/later.md"]]);
  assert.deepEqual(Object.keys(w.item("travel").paths).sort(), ["docs/img/map.png", "docs/travel.md"], "travel writes its page and its picture again");
  assert.deepEqual([Object.keys(w.item("later").paths), w.item("later").shown.copies], [["docs/later.md"], { "docs/img/map.png": gitSha(PNG) }], "and later holds the picture as a copy");
  assert.equal(w.files()["docs/travel.md"], "# Travel\n\n![Map](img/map.png)\n", "travel is back on GitHub");
  assert.deepEqual(onGithub(w, "docs/img/map.png"), PNG);
  await sendsNothing(w);
});

test("a picture .bikeshedignore leaves out stays its page's through Put back: no copy holder takes it while the line stands, nor once it goes (ruling 4b-R46)", async () => {
  const w = await sharedWorld();
  w.push({ ".bikeshedignore": "/docs/img/map.png\n" });
  w.clock += MIN;
  await w.pass();
  // GitHub removes both pages, and Put back sends them again: alpha's record never names the picture the line leaves out.
  w.push({ "docs/alpha.md": null, "docs/beta.md": null });
  w.clock += MIN;
  await w.pass();
  for (let i = 0; i < 3 && w.mapping("hb").state === "paused"; i++) {
    assert.equal((await w.op({ op: "putBack", folderId: "hb" })).status, 200);
    await w.drain();
    w.clock += MIN;
    await w.pass();
  }
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.pass();
  }
  assert.deepEqual([stateOf(w, "alpha").slice(0, 2), stateOf(w, "beta").slice(0, 2)], [["partial", "ignored"], ["partial", "ignored"]]);
  assert.equal(Object.hasOwn(w.item("beta").paths, "docs/img/map.png"), false, "beta never takes over what the line leaves out");
  assert.deepEqual(w.item("beta").shown.copies, { "docs/img/map.png": gitSha(PNG) });
  // The line goes: alpha writes its picture again, the bytes GitHub has, and beta keeps its copy.
  w.push({ ".bikeshedignore": null });
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.pass();
  }
  assert.deepEqual([stateOf(w, "alpha"), stateOf(w, "beta")], [["synced", undefined, "docs/alpha.md"], ["synced", undefined, "docs/beta.md"]]);
  assert.equal(w.item("alpha").paths["docs/img/map.png"], gitSha(PNG));
  assert.deepEqual([Object.keys(w.item("beta").paths), w.item("beta").shown.copies], [["docs/beta.md"], { "docs/img/map.png": gitSha(PNG) }]);
  await sendsNothing(w);
});

test("the hand-over gives nothing .bikeshedignore leaves out: the writer of such a picture in the Trash leaves it written by nobody until the line goes (ruling 4b-R46)", async () => {
  const w = await sharedWorld();
  w.push({ ".bikeshedignore": "/docs/img/map.png\n" });
  w.clock += MIN;
  await w.pass();
  await w.run(() => require("../lib/lib/trash.js").trashDocument({ db: w.db, caller: { uid: "u-ana", emailLower: "ana@example.com", channel: "web" }, actor: { uid: "u-ana", email: "ana@example.com", channel: "web" } }, "alpha"));
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.pass();
  }
  assert.equal(w.item("alpha"), undefined, "alpha's record went with it");
  assert.deepEqual([Object.keys(w.item("beta").paths), w.item("beta").shown.copies], [["docs/beta.md"], { "docs/img/map.png": gitSha(PNG) }], "beta takes over nothing the line leaves out");
  assert.deepEqual(onGithub(w, "docs/img/map.png"), PNG, "and nothing deletes it");
  // The line goes: beta takes it over from its copy's agreed hash, with nothing to commit.
  const commits = w.commits().length;
  w.push({ ".bikeshedignore": null });
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.pass();
  }
  assert.deepEqual([Object.keys(w.item("beta").paths).sort(), w.item("beta").shown.copies], [["docs/beta.md", "docs/img/map.png"], {}]);
  assert.equal(w.commits().length, commits + 1, "only the push that took the line out");
  assert.deepEqual(stateOf(w, "beta"), ["synced", undefined, "docs/beta.md"]);
});

test("a page Put back let go of is sent again whatever became of its copies, and takes nothing over until its record names its page (ruling 4b-R46)", async () => {
  const w = await sharedWorld();
  // Ana moves alpha, which writes the picture, into Guides; GitHub then removes the whole folder, and Put back sends it all again.
  await w.run(() => require("../lib/lib/management.js").moveDocument(anaActs(w), "alpha", "guides"));
  w.push({ "docs/alpha.md": null, "docs/beta.md": null, "docs/img/map.png": null });
  w.clock += MIN;
  await w.pass();
  for (let i = 0; i < 3 && w.mapping("hb").state === "paused"; i++) {
    assert.equal((await w.op({ op: "putBack", folderId: "hb" })).status, 200);
    await w.drain();
    w.clock += MIN;
    await w.pass();
  }
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.pass();
  }
  assert.equal(Object.hasOwn(w.item("beta").paths, "docs/beta.md"), true, "beta's record names its page");
  assert.deepEqual([stateOf(w, "alpha"), stateOf(w, "beta")], [["synced", undefined, "docs/Guides/alpha.md"], ["synced", undefined, "docs/beta.md"]]);
  assert.deepEqual(Object.keys(w.item("alpha").paths).sort(), ["docs/Guides/alpha.md", "docs/Guides/img/map.png"], "alpha writes its picture beside it, where it is now");
  // Nothing writes the old picture any more, and GitHub removed it: its removal comes in to the page that held it as a copy.
  assert.deepEqual([Object.keys(w.item("beta").paths), w.item("beta").shown.copies], [["docs/beta.md"], {}]);
  assert.equal(w.store.get(`docs/beta/versions/${w.doc("beta").currentVersion}`).files.includes("img/map.png"), false);
  await sendsNothing(w);
});

/** Ana, acting in Bikeshed's own windows. */
const anaActs = (w) => ({ db: w.db, caller: { uid: "u-ana", emailLower: "ana@example.com", channel: "web" }, actor: { uid: "u-ana", email: "ana@example.com", channel: "web" } });

test("a loose page back from the Trash goes back to its old path, its picture where it was, and the next pass commits nothing (ruling 4b-R47)", async () => {
  const w = world();
  w.push({ "docs/travel.md": "# Travel\n\n![Map](img/map.png)\n", "docs/img/map.png": PNG });
  await w.pass();
  assert.equal(w.doc("travel").sync.base, "docs", "its marker keeps where its version's root sits");
  await w.run(() => require("../lib/lib/trash.js").trashDocument(anaActs(w), "travel"));
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.item("travel"), Object.keys(w.files()).sort()], [undefined, ["README.md", "docs/img/map.png"]], "the page goes, its picture stays");
  assert.equal(w.doc("travel").sync.base, "docs", "and its marker keeps its base in the Trash");
  await w.run(() => require("../lib/lib/trash.js").restoreDocument(anaActs(w), "travel"));
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "docs/img/map.png", "docs/travel.md"], "one file at its old path, nothing under docs/travel/");
  assert.deepEqual(stateOf(w, "travel"), ["synced", undefined, "docs/travel.md"]);
  assert.deepEqual([Object.keys(w.item("travel").paths).sort(), w.item("travel").shown], [["docs/img/map.png", "docs/travel.md"], { base: "docs", copies: {} }], "its picture its own again, at the bytes GitHub has");
  await sendsNothing(w);
});

test("a loose page followed into its owner's other mapping, put in the Trash and restored, comes back loose (rulings R85, 4b-R47)", async () => {
  // Its marker keeps the base it had in the first mapping, outside the one it syncs in now: read as no base at all, the page came back
  // as a directory, its marker still saying it is loose.
  const w = world({ maps: ["hb", "ben"] });
  Object.assign(w.store.get("folders/ben-notes"), owned("ana"), { name: "Notes" });
  Object.assign(w.mapping("ben-notes"), { ownerUid: "u-ana", ownerEmail: "ana@example.com", githubLogin: "ana-gh" });
  const page = "# Travel\n\n![Map](img/map.png)\n";
  w.push({ "docs/travel.md": page, "docs/img/map.png": PNG });
  await w.pass();
  assert.equal(w.doc("travel").sync.base, "docs");
  w.push({ "docs/travel.md": null, "ben/travel.md": page }, { renames: { "docs/travel.md": "ben/travel.md" } });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.doc("travel").folderId, w.item("travel").root, stateOf(w, "travel")], ["ben-notes", "ben-notes", ["synced", undefined, "ben/travel.md"]], "followed into Notes, the same document");
  await w.run(() => require("../lib/lib/trash.js").trashDocument(anaActs(w), "travel"));
  w.clock += MIN;
  await w.pass();
  assert.equal(w.item("travel"), undefined, "its record went with its page");
  await w.run(() => require("../lib/lib/trash.js").restoreDocument(anaActs(w), "travel"));
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.pass();
  }
  const rec = w.item("travel");
  assert.deepEqual(stateOf(w, "travel"), ["synced", undefined, "ben/travel.md"], "one file where it was in Notes");
  assert.equal(w.files()["ben/travel/index.md"], undefined, "never a directory");
  assert.ok(rec.shown && Object.hasOwn(rec.paths, "ben/travel.md"), "a loose page's record");
  assert.equal(w.doc("travel").sync.base, rec.shown.base, "its marker keeps its record's base");
  await sendsNothing(w);
});

/** A loose page in Guides that writes its picture, sent, put in the Trash, sent, restored, then sent back by a pass that dies once the branch has moved to its commit, before its record is written: only the write-ahead record knows what it agreed. */
async function restoredThenDies() {
  const w = world();
  w.push({ "docs/Guides/travel.md": "# Travel\n\n![Map](img/map.png)\n", "docs/Guides/img/map.png": PNG, "docs/Guides/other.md": "# Other\n", "docs/plan.md": "# Plan\n" });
  await w.pass();
  assert.deepEqual(w.item("travel")?.shown, { base: "docs/Guides", copies: {} });
  await w.run(() => require("../lib/lib/trash.js").trashDocument(anaActs(w), "travel"));
  w.clock += MIN;
  await w.pass();
  assert.equal(w.item("travel"), undefined, "its record went with its page");
  await w.run(() => require("../lib/lib/trash.js").restoreDocument(anaActs(w), "travel"));
  let lost = false;
  w.tap({
    after: (req) => {
      if (req.method === "PATCH" && !lost) {
        lost = true;
        throw new TypeError("fetch failed", { cause: Object.assign(new Error("other side closed"), { code: "UND_ERR_SOCKET" }) });
      }
    },
  });
  w.clock += MIN;
  await assert.rejects(w.pass());
  setTransport(w.gh.transport);
  assert.equal(w.files()["docs/Guides/travel.md"], "# Travel\n\n![Map](img/map.png)\n", "its commit landed");
  assert.equal(w.item("travel"), undefined, "its record wasn't written");
  assert.deepEqual(w.conn().pending.items.find((i) => i.docId === "travel")?.shown, { base: "docs/Guides", copies: {} }, "the write-ahead record knows it is a loose page");
  return w;
}

test("a loose page sent back by a pass that dies after its commit, then put in the Trash, keeps its picture: the next pass deletes nothing it keeps (ruling 4b-R58)", async () => {
  const w = await restoredThenDies();
  await w.run(() => require("../lib/lib/trash.js").trashDocument(anaActs(w), "travel"));
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], undefined, "its page goes from GitHub");
  assert.deepEqual(onGithub(w, "docs/Guides/img/map.png"), PNG, "and its picture, a file it keeps, stays");
});

test("a loose page sent back by a pass that dies after its commit follows GitHub's move of its folder as one whose pass never died does: the next pass holds nothing (ruling 4b-R58)", async () => {
  const w = await restoredThenDies();
  w.push(
    { "docs/Guides/travel.md": null, "docs/Guides/img/map.png": null, "docs/Guides/other.md": null, "docs/Manuals/travel.md": "# Travel\n\n![Map](img/map.png)\n", "docs/Manuals/img/map.png": PNG, "docs/Manuals/other.md": "# Other\n" },
    { renames: { "docs/Guides/travel.md": "docs/Manuals/travel.md", "docs/Guides/img/map.png": "docs/Manuals/img/map.png", "docs/Guides/other.md": "docs/Manuals/other.md" } },
  );
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.pass();
  }
  assert.deepEqual(stateOf(w, "travel"), ["synced", undefined, "docs/Manuals/travel.md"], "it went where GitHub moved it, held by nothing");
  assert.ok(w.item("travel")?.shown, "still a loose page's record, as one whose pass never died is");
  await sendsNothing(w);
});

test("a loose page back from the Trash while another page writes its picture holds a copy of it (ruling 4b-R47)", async () => {
  const w = await sharedWorld();
  await w.run(() => require("../lib/lib/trash.js").trashDocument(anaActs(w), "alpha"));
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.pass();
  }
  assert.deepEqual(Object.keys(w.item("beta").paths).sort(), ["docs/beta.md", "docs/img/map.png"], "beta took the picture over");
  await w.run(() => require("../lib/lib/trash.js").restoreDocument(anaActs(w), "alpha"));
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([stateOf(w, "alpha"), stateOf(w, "beta")], [["synced", undefined, "docs/alpha.md"], ["synced", undefined, "docs/beta.md"]]);
  assert.deepEqual([Object.keys(w.item("alpha").paths), w.item("alpha").shown], [["docs/alpha.md"], { base: "docs", copies: { "docs/img/map.png": gitSha(PNG) } }], "alpha holds it as a copy");
  assert.deepEqual(Object.keys(w.item("beta").paths).sort(), ["docs/beta.md", "docs/img/map.png"], "beta still writes it");
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "docs/alpha.md", "docs/beta.md", "docs/img/map.png"]);
  await sendsNothing(w);
});

test("a loose page back from the Trash while the page that took its picture over waits on Put back holds a copy, and that page comes back writing it (rulings 4b-R46, 4b-R47)", async () => {
  const w = world();
  w.push({ ...SHARED, "docs/other.md": "# Other\n" });
  await w.pass();
  await w.run(() => require("../lib/lib/trash.js").trashDocument(anaActs(w), "alpha"));
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.pass();
  }
  assert.deepEqual(Object.keys(w.item("beta").paths).sort(), ["docs/beta.md", "docs/img/map.png"], "beta took the picture over");
  // GitHub removes beta and another page, the picture staying: the folder pauses, and alpha comes back meanwhile.
  w.push({ "docs/beta.md": null, "docs/other.md": null });
  w.clock += MIN;
  await w.pass();
  await w.run(() => require("../lib/lib/trash.js").restoreDocument(anaActs(w), "alpha"));
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason], ["paused", "deletes"]);
  for (let i = 0; i < 3 && w.mapping("hb").state === "paused"; i++) {
    assert.equal((await w.op({ op: "putBack", folderId: "hb" })).status, 200);
    await w.drain();
    w.clock += MIN;
    await w.pass();
  }
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([stateOf(w, "alpha"), stateOf(w, "beta")], [["synced", undefined, "docs/alpha.md"], ["synced", undefined, "docs/beta.md"]]);
  assert.deepEqual(Object.keys(w.item("beta").paths).sort(), ["docs/beta.md", "docs/img/map.png"], "beta writes its page and the picture again");
  assert.deepEqual([Object.keys(w.item("alpha").paths), w.item("alpha").shown], [["docs/alpha.md"], { base: "docs", copies: { "docs/img/map.png": gitSha(PNG) } }], "alpha holds it as a copy");
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "docs/alpha.md", "docs/beta.md", "docs/img/map.png", "docs/other.md"]);
  await sendsNothing(w);
});

test("two loose pages back from the Trash together that show one picture nobody writes: the first by path writes it, the other holds a copy (ruling 4b-R47)", async () => {
  const w = await sharedWorld();
  for (const id of ["alpha", "beta"]) await w.run(() => require("../lib/lib/trash.js").trashDocument(anaActs(w), id));
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.item("alpha"), w.item("beta"), Object.keys(w.files()).sort()], [undefined, undefined, ["README.md", "docs/img/map.png"]], "the pages go, their picture stays");
  for (const id of ["beta", "alpha"]) await w.run(() => require("../lib/lib/trash.js").restoreDocument(anaActs(w), id));
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([stateOf(w, "alpha"), stateOf(w, "beta")], [["synced", undefined, "docs/alpha.md"], ["synced", undefined, "docs/beta.md"]]);
  assert.deepEqual([Object.keys(w.item("alpha").paths).sort(), w.item("alpha").shown], [["docs/alpha.md", "docs/img/map.png"], { base: "docs", copies: {} }], "alpha writes it");
  assert.deepEqual([Object.keys(w.item("beta").paths), w.item("beta").shown], [["docs/beta.md"], { base: "docs", copies: { "docs/img/map.png": gitSha(PNG) } }], "beta holds it as a copy");
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "docs/alpha.md", "docs/beta.md", "docs/img/map.png"]);
  await sendsNothing(w);
});

test("a held loose page that writes its picture too is named by its page, in its status and in what needs attention, never by the directory they share (ruling 4b-R50)", async () => {
  const w = world();
  w.push({ "docs/travel.md": "# Travel\n\n![Map](img/map.png)\n", "docs/img/map.png": PNG });
  await w.pass();
  assert.deepEqual(Object.keys(w.item("travel").paths).sort(), ["docs/img/map.png", "docs/travel.md"]);
  // Renamed in Bikeshed while GitHub renames it too: changed on both sides, and held.
  w.doc("travel").fileName = "trip.md";
  w.push({ "docs/travel.md": null, "docs/voyage.md": "# Travel\n\n![Map](img/map.png)\n" }, { renames: { "docs/travel.md": "docs/voyage.md" } });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "travel").slice(0, 2), ["held", "changed-on-github"]);
  assert.equal(w.doc("travel").sync.path, "docs/travel.md", "its status names its page");
  assert.deepEqual(w.mapping("hb").attention.map((a) => [a.docId, a.path]), [["travel", "docs/travel.md"]], "and so does what needs attention");
});

test("two pages arriving in one pass that show one new file: exactly one writes it, at the send's hand-over too", async () => {
  const w = world();
  w.push({ ...SHARED, "docs/gamma.md": "# Gamma\n\n![Map](img/map.png)\n" });
  await w.pass();
  assert.deepEqual([w.item("beta").shown.copies, w.item("gamma").shown.copies], [{ "docs/img/map.png": gitSha(PNG) }, { "docs/img/map.png": gitSha(PNG) }]);
  w.doc("alpha").trashed = { at, by: "u-ana", batch: "b1" };
  w.clock += MIN;
  await w.pass();
  w.clock += MIN;
  await w.pass();
  const writers = ["beta", "gamma"].filter((id) => Object.hasOwn(w.item(id).paths, "docs/img/map.png"));
  assert.deepEqual(writers, ["beta"], "the first page by path, and only it");
  assert.deepEqual(w.item("gamma").shown.copies, { "docs/img/map.png": gitSha(PNG) });
  await sendsNothing(w);
});

test("a file Bikeshed adds to a loose page is committed beside it, and the page stays one file at its path", async () => {
  const w = world();
  w.push({ "docs/notes.md": "# Notes\n" });
  await w.pass();
  const text = "# Notes\n\n![New](img/new.png)\n";
  w.publish("notes", "hb", loosePage(text, { "img/new.png": PNG }));
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/notes.md"], text, "one file at its path");
  assert.deepEqual(onGithub(w, "docs/img/new.png"), PNG, "beside it, at its path in the version");
  assert.equal(Object.keys(w.files()).some((p) => p.startsWith("docs/notes/")), false, "never a directory of its name");
  assert.deepEqual(w.item("notes").paths, { "docs/img/new.png": gitSha(PNG), "docs/notes.md": gitSha(text) });
  assert.deepEqual(w.item("notes").shown, { base: "docs", copies: {} });
  assert.deepEqual(stateOf(w, "notes"), ["synced", undefined, "docs/notes.md"]);
  await sendsNothing(w);
});

test("dropping a file from a loose page's version in Bikeshed deletes nothing on GitHub", async () => {
  const w = world();
  w.push({ "docs/travel.md": "# Travel\n\n![Map](img/map.png)\n", "docs/img/map.png": PNG });
  await w.pass();
  w.publish("travel", "hb", loosePage("# Travel\n\nNo map.\n", { "img/added.png": PNG2 }));
  w.clock += MIN;
  await w.pass();
  w.publish("travel", "hb", loosePage("# Travel\n\nNothing beside it.\n"));
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([onGithub(w, "docs/img/map.png"), onGithub(w, "docs/img/added.png")], [PNG, PNG2], "neither what it showed nor what Bikeshed added");
  assert.equal(w.files()["docs/travel.md"], "# Travel\n\nNothing beside it.\n");
  assert.deepEqual(w.item("travel").paths, { "docs/travel.md": gitSha("# Travel\n\nNothing beside it.\n") }, "its record lets go of them");
  assert.equal(w.asked("POST", "/git/trees").every((r) => r.json.tree.every((e) => e.sha !== null || e.path === "docs/travel.md")), true, "no tree removed anything but the page's old bytes");
  await sendsNothing(w);
});

test("a loose page moved in Bikeshed takes the files it writes with it, so what it shows still resolves, and a file added after the move lands beside it", async () => {
  const w = world();
  const text = "# Notes\n\n![A](img/a.png)\n";
  w.push({ "docs/notes.md": text, "docs/img/a.png": PNG });
  await w.pass();
  w.doc("notes").folderId = "guides";
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/Guides/notes.md"], text, "the page moves");
  assert.equal(w.files()["docs/notes.md"], undefined);
  assert.deepEqual(onGithub(w, "docs/Guides/img/a.png"), PNG, "its picture moves with it, where its reference finds it");
  assert.equal(onGithub(w, "docs/img/a.png"), undefined, "and is gone from where it was");
  assert.deepEqual(w.item("notes").paths, { "docs/Guides/notes.md": gitSha(text), "docs/Guides/img/a.png": gitSha(PNG) });
  assert.equal(w.item("notes").shown.base, "docs/Guides", "its record's base follows the page");
  assert.equal(w.doc("notes").sync.base, "docs/Guides", "and so does its marker's");
  await sendsNothing(w);
  w.publish("notes", "guides", loosePage(text, { "img/a.png": PNG, "img/later.png": PNG2 }));
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(onGithub(w, "docs/Guides/img/later.png"), PNG2, "a file added after the move lands beside it");
  assert.deepEqual(Object.keys(w.item("notes").paths).sort(), ["docs/Guides/img/a.png", "docs/Guides/img/later.png", "docs/Guides/notes.md"]);
  assert.deepEqual(stateOf(w, "notes"), ["synced", undefined, "docs/Guides/notes.md"]);
  await sendsNothing(w);
});

test("a loose page whose folder is renamed in Bikeshed moves with its stylesheet and picture, at the same paths beside it, in one commit", async () => {
  const w = world();
  const page = "<!doctype html><title>Plan</title><link rel=stylesheet href=plan.css><img src=img/hero.png>\n";
  w.push({ "docs/Guides/plan.html": page, "docs/Guides/plan.css": "body { margin: 0 }\n", "docs/Guides/img/hero.png": PNG });
  await w.pass();
  assert.deepEqual(Object.keys(w.item("plan").paths).sort(), ["docs/Guides/img/hero.png", "docs/Guides/plan.css", "docs/Guides/plan.html"]);
  const commits = w.commits().length;
  w.store.get("folders/guides").name = "Launch 2027";
  w.clock += MIN;
  await w.pass();
  assert.equal(w.commits().length, commits + 1, "one commit");
  const files = w.files();
  assert.deepEqual(Object.keys(files).filter((f) => f.startsWith("docs/")).sort(), ["docs/Launch 2027/img/hero.png", "docs/Launch 2027/plan.css", "docs/Launch 2027/plan.html"], "nothing left behind in the old folder");
  assert.equal(files["docs/Launch 2027/plan.css"], "body { margin: 0 }\n");
  assert.deepEqual(onGithub(w, "docs/Launch 2027/img/hero.png"), PNG);
  assert.equal(w.item("plan").shown.base, "docs/Launch 2027");
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/Launch 2027/plan.html"]);
  assert.equal(w.doc("plan").currentVersion, "v1", "no version: nothing of it changed");
  await sendsNothing(w);
});

test("a loose page moved in Bikeshed leaves a file another page shows where it is, for that page, and moves the rest", async () => {
  const w = world();
  w.push({ ...SHARED, "docs/alpha.css": "p { color: red }\n", "docs/alpha.md": "# Alpha\n\n![Map](img/map.png)\n\n<link rel=stylesheet href=alpha.css>\n" });
  await w.pass();
  assert.deepEqual(w.item("beta").shown.copies, { "docs/img/map.png": gitSha(PNG) }, "beta shows alpha's picture");
  assert.ok(w.item("alpha").paths["docs/alpha.css"], "alpha writes its stylesheet");
  w.doc("alpha").folderId = "guides";
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(onGithub(w, "docs/img/map.png"), PNG, "the picture beta shows stays");
  assert.equal(onGithub(w, "docs/Guides/img/map.png"), undefined, "and isn't written twice");
  assert.equal(w.files()["docs/Guides/alpha.css"], "p { color: red }\n", "alpha's own stylesheet moves with it");
  assert.equal(w.files()["docs/alpha.css"], undefined);
  assert.deepEqual(Object.keys(w.item("alpha").paths).sort(), ["docs/Guides/alpha.css", "docs/Guides/alpha.md", "docs/img/map.png"]);
  assert.deepEqual(w.item("beta").shown.copies, { "docs/img/map.png": gitSha(PNG) }, "beta still shows it there");
  await sendsNothing(w);
});

test("4b-R28: a crash after the commit lands and before the records are written keeps a loose page's shown, copies included, exactly", async () => {
  const w = await sharedWorld();
  const shown = JSON.parse(JSON.stringify(w.item("beta").shown));
  w.publish("beta", "hb", loosePage("# Beta, edited\n\n![Map](img/map.png)\n", { "img/map.png": PNG }));
  let lost = false;
  w.tap({
    after: (req) => {
      if (req.method === "PATCH" && !lost) {
        lost = true;
        // The branch moved; the answer never arrived.
        throw new TypeError("fetch failed", { cause: Object.assign(new Error("other side closed"), { code: "UND_ERR_SOCKET" }) });
      }
    },
  });
  w.clock += MIN;
  await assert.rejects(w.pass(), (e) => e.name === "GithubError" && !e.permanent);
  assert.equal(w.conn().pending.commit, w.head().sha, "the commit landed, and its records weren't written");
  w.clock += MIN;
  await w.pass();
  assert.equal(w.conn().pending, undefined, "settled");
  assert.equal(w.item("beta").version, "v2");
  assert.deepEqual(w.item("beta").shown, shown, "shown, copies included, exactly as it was");
  assert.deepEqual(shown, { base: "docs", copies: { "docs/img/map.png": gitSha(PNG) } });
  assert.deepEqual(stateOf(w, "beta"), ["synced", undefined, "docs/beta.md"]);
  await sendsNothing(w);
});

test("a copy dropped from its page's version in Bikeshed leaves its record, and nothing is deleted on GitHub", async () => {
  const w = await sharedWorld();
  const commits = w.commits().length;
  w.publish("beta", "hb", loosePage("# Beta\n\nNo map.\n"));
  w.clock += MIN;
  await w.pass();
  assert.equal(w.commits().length, commits + 1);
  assert.equal(w.commits()[0].message, "Update docs/beta.md\n\n- docs/beta.md: updated by Ana K", "only its page");
  assert.deepEqual(onGithub(w, "docs/img/map.png"), PNG);
  assert.deepEqual(w.item("beta").shown, { base: "docs", copies: {} }, "it holds no copy of it any more");
  assert.deepEqual(stateOf(w, "beta"), ["synced", undefined, "docs/beta.md"]);
  // GitHub's next change to the picture is alpha's alone.
  w.push({ "docs/img/map.png": PNG2 });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(storedAt(w, "alpha", "img/map.png"), PNG2);
  assert.equal(storedAt(w, "beta", "img/map.png"), undefined, "nothing comes back into the page that dropped it");
  await sendsNothing(w);
});

test("a loose page moved into another synced folder goes there as one file, with what it shows beside it, and what it left stays", async () => {
  const w = world({ maps: ["hb", "ben"] });
  w.push(SHARED);
  await w.pass();
  const d = w.doc("beta");
  d.folderId = "ben-notes";
  d.sync = { ...d.sync, root: "ben-notes" };
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["ben/beta.md"], SHARED["docs/beta.md"], "one file at its path there");
  assert.deepEqual(onGithub(w, "ben/img/map.png"), PNG, "what it showed beside it there, its own to write");
  assert.equal(Object.keys(w.files()).some((p) => p.startsWith("ben/beta/")), false, "never a directory of its name");
  assert.equal(w.files()["docs/beta.md"], undefined, "its page left the other folder");
  assert.deepEqual(onGithub(w, "docs/img/map.png"), PNG, "and the picture there stays, alpha's to write");
  assert.deepEqual([w.item("beta").root, w.item("beta").path, w.item("beta").shown], ["ben-notes", "ben/beta.md", { base: "ben", copies: {} }]);
  assert.deepEqual(w.item("beta").paths, { "ben/beta.md": gitSha(SHARED["docs/beta.md"]), "ben/img/map.png": gitSha(PNG) });
  assert.deepEqual(Object.keys(w.item("alpha").paths).sort(), ["docs/alpha.md", "docs/img/map.png"]);
  assert.deepEqual(stateOf(w, "beta"), ["synced", undefined, "ben/beta.md"]);
  assert.equal(w.doc("beta").sync.base, "ben", "its marker's base follows its record's (ruling 4b-R47)");
  await sendsNothing(w);
});

test("a crash after the commit took a loose page into another synced folder settles its record there as one beside its page", async () => {
  const w = world({ maps: ["hb", "ben"] });
  w.push(SHARED);
  await w.pass();
  const d = w.doc("beta");
  d.folderId = "ben-notes";
  d.sync = { ...d.sync, root: "ben-notes" };
  let lost = false;
  w.tap({
    after: (req) => {
      if (req.method === "PATCH" && !lost) {
        lost = true;
        throw new TypeError("fetch failed", { cause: Object.assign(new Error("other side closed"), { code: "UND_ERR_SOCKET" }) });
      }
    },
  });
  w.clock += MIN;
  await assert.rejects(w.pass(), (e) => e.name === "GithubError" && !e.permanent);
  assert.equal(w.conn().pending.commit, w.head().sha);
  w.clock += MIN;
  await w.pass();
  assert.equal(w.conn().pending, undefined);
  assert.deepEqual([w.item("beta").root, w.item("beta").shown], ["ben-notes", { base: "ben", copies: {} }], "as the pass that made the commit would have written it");
  assert.deepEqual(stateOf(w, "beta"), ["synced", undefined, "ben/beta.md"]);
  await sendsNothing(w);
});

test("a copy changed in Bikeshed holds back only GitHub's change to that file: GitHub's edit to its page comes in beside Bikeshed's copy, and the page still reads partial shared-file (ruling 4b-R33)", async () => {
  const w = await sharedWorld();
  w.publish("beta", "hb", loosePage(SHARED["docs/beta.md"], { "img/map.png": PNG2 }));
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "beta"), ["partial", "shared-file", "docs/beta.md"]);
  const commits = w.commits().length;
  const edited = "# Beta\n\nEdited on GitHub.\n\n![Map](img/map.png)\n";
  w.push({ "docs/beta.md": edited });
  w.clock += MIN;
  const imported = [];
  const set = w.store.set;
  w.store.set = function (key, value) {
    if (key === `${CONN}/items/beta`) imported.push(JSON.parse(JSON.stringify(value.gitOf)));
    return set.call(w.store, key, value);
  };
  await w.pass();
  w.store.set = set;
  assert.deepEqual(imported[0]?.[sha256(PNG2)], { gitSha: gitSha(PNG2), text: false }, "the import's own record still knows Bikeshed's bytes for the copy, so they still read as changed");
  assert.equal(w.doc("beta").currentVersion, "v3", "GitHub's edit comes in as a version of its own");
  assert.equal(storedAt(w, "beta", "index.md").toString("utf8"), edited);
  assert.deepEqual(storedAt(w, "beta", "img/map.png"), PNG2, "Bikeshed's change to the copy stays");
  assert.deepEqual(stateOf(w, "beta"), ["partial", "shared-file", "docs/beta.md"], "and still says so");
  assert.deepEqual(w.doc("beta").sync.detail, ["docs/img/map.png"]);
  assert.deepEqual(w.item("beta").paths, { "docs/beta.md": gitSha(edited) });
  assert.deepEqual(w.item("beta").shown.copies, { "docs/img/map.png": gitSha(PNG) }, "its copy still agrees what GitHub has");
  assert.equal(w.commits().length, commits + 1, "only GitHub's own push");
  assert.deepEqual(onGithub(w, "docs/img/map.png"), PNG);
  await sendsNothing(w);
});

test("a page edited in Bikeshed is committed while its copy stays partial shared-file", async () => {
  const w = await sharedWorld();
  w.publish("beta", "hb", loosePage(SHARED["docs/beta.md"], { "img/map.png": PNG2 }));
  w.clock += MIN;
  await w.pass();
  const commits = w.commits().length;
  const edited = "# Beta, edited in Bikeshed\n\n![Map](img/map.png)\n";
  w.publish("beta", "hb", loosePage(edited, { "img/map.png": PNG2 }));
  w.clock += MIN;
  await w.pass();
  assert.equal(w.commits().length, commits + 1);
  assert.equal(w.commits()[0].message, "Update docs/beta.md\n\n- docs/beta.md: updated by Ana K", "its page alone");
  assert.equal(w.files()["docs/beta.md"], edited);
  assert.deepEqual(onGithub(w, "docs/img/map.png"), PNG, "never its copy");
  assert.deepEqual(stateOf(w, "beta"), ["partial", "shared-file", "docs/beta.md"]);
  await sendsNothing(w);
});

test("a page GitHub edits to stop showing a copy Bikeshed changed keeps Bikeshed's copy, and still says so (ruling 4b-R33)", async () => {
  const w = await sharedWorld();
  w.publish("beta", "hb", loosePage(SHARED["docs/beta.md"], { "img/map.png": PNG2 }));
  w.clock += MIN;
  await w.pass();
  const edited = "# Beta\n\nNo map on GitHub.\n";
  w.push({ "docs/beta.md": edited });
  w.clock += MIN;
  await w.pass();
  assert.equal(storedAt(w, "beta", "index.md").toString("utf8"), edited, "GitHub's edit comes in");
  assert.deepEqual(storedAt(w, "beta", "img/map.png"), PNG2, "Bikeshed's change to the copy is never dropped by GitHub's");
  assert.deepEqual(w.item("beta").shown.copies, { "docs/img/map.png": gitSha(PNG) });
  assert.deepEqual(stateOf(w, "beta"), ["partial", "shared-file", "docs/beta.md"]);
  await sendsNothing(w);
});

test("4b-R31: a loose page withheld from a public repository removes only its page: what it shows and what Bikeshed added stay on GitHub as they are, and its record lets go of them", async () => {
  const w = world();
  Object.assign(w.gh.state.repos[7][0], { visibility: "public", private: false });
  Object.assign(w.store.get(CONN), { visibility: "public", private: false });
  const open = { visibility: "public", reach: [{ folderId: "hb", visibility: "public", expiresAt: null }] };
  Object.assign(w.store.get("folders/hb"), open);
  Object.assign(w.store.get("folders/guides"), { reach: open.reach });
  const text = "# Notes\n\n![A](img/a.png)\n";
  w.push({ "docs/notes.md": text, "docs/img/a.png": PNG });
  await w.pass();
  const page = `${text}\n![B](img/added.png)\n`;
  w.publish("notes", "hb", loosePage(page, { "img/a.png": PNG, "img/added.png": PNG2 }));
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(Object.keys(w.item("notes").paths).sort(), ["docs/img/a.png", "docs/img/added.png", "docs/notes.md"]);
  // Its owner keeps it at home outside every synced folder, and Dana, who may edit it, lists it in Guides: not public itself, it may
  // not be in a public repository.
  await file(w, "notes", { folder: "plain" }, "ana");
  w.store.set("profiles/u-dana", { name: "Dana R", chosen: true });
  w.store.set("users/u-dana", { uid: "u-dana", email: "dana@example.com" });
  const guides = w.store.get("folders/guides");
  for (const key of ["members", "suggesterMembers", "editorMembers"]) guides[key] = [...guides[key], "dana@example.com"].sort();
  guides.editors = ["dana@example.com"];
  Object.assign(w.doc("notes"), { editors: ["dana@example.com"] });
  await w.run(() => persistDocMembership(w.db, w.db.collection("docs").doc("notes")));
  await file(w, "notes", { folder: "guides", role: "editor" });
  const commits = w.commits().length;
  w.clock += MIN;
  await w.pass();
  assert.equal(w.commits().length, commits + 1);
  assert.deepEqual(w.asked("POST", "/git/trees").at(-1).json.tree.map((e) => [e.path, e.sha]), [["docs/notes.md", null]], "the commit deletes its page and nothing else");
  assert.deepEqual([onGithub(w, "docs/img/a.png"), onGithub(w, "docs/img/added.png")], [PNG, PNG2], "what it showed and what Bikeshed added stay, their bytes unchanged");
  assert.equal(w.files()["docs/notes.md"], undefined);
  assert.deepEqual(stateOf(w, "notes")[1], "public-repo");
  assert.equal(w.item("notes"), undefined, "its record lets go of them");
  const head = w.head().sha;
  w.clock += MIN;
  await w.pass();
  assert.equal(w.head().sha, head, "nothing more is sent for them");
});

test("the hand-over writes nothing, and stops the pass, once the lease isn't this pass's", async () => {
  const { handOverRecords, recordOf } = require("../lib/lib/github/send.js");
  const w = await sharedWorld();
  w.doc("alpha").trashed = { at, by: "u-ana", batch: "b1" };
  w.clock += MIN;
  await w.pass();
  const beta = recordOf(w.item("beta"));
  const handed = new Map([["beta", { paths: { ...beta.paths, "docs/img/map.png": gitSha(PNG) }, copies: {} }]]);
  const until = Timestamp.fromMillis(w.clock + 10 * MIN);
  const p = { db: w.db, connId: C, holder: "this-pass", run: "r1", now: () => w.clock, leaseMs: 10 * MIN, worked: false };
  for (const lease of [{ holder: "another", run: "r1", until }, { holder: "this-pass", run: "r2", until }]) {
    w.conn().lease = lease;
    const records = new Map([["beta", beta]]);
    await assert.rejects(w.run(() => handOverRecords(p, handed, records)), (e) => e.name === "LeaseLost", JSON.stringify(lease));
    assert.deepEqual(w.item("beta").shown.copies, { "docs/img/map.png": gitSha(PNG) }, "nothing written");
    assert.deepEqual(records.get("beta"), beta, "and nothing taken as written");
  }
  w.conn().lease = { holder: "this-pass", run: "r1", until };
  await w.run(() => handOverRecords(p, handed, new Map([["beta", beta]])));
  assert.deepEqual(w.item("beta").shown.copies, {}, "under its own lease, it writes");
});

// --- A change Bikeshed never sends, and GitHub's edit, in one interval (ruling 4b-R35) ----------------------

test("4b-R35: a copy changed in Bikeshed and GitHub's page edit in one interval: GitHub's edit comes in onto Bikeshed's version, which keeps its copy, and the page reads partial shared-file", async () => {
  const w = await sharedWorld();
  w.publish("beta", "hb", loosePage(SHARED["docs/beta.md"], { "img/map.png": PNG2 }));
  const edited = "# Beta\n\nEdited on GitHub.\n\n![Map](img/map.png)\n";
  w.push({ "docs/beta.md": edited });
  const commits = w.commits().length;
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("beta").currentVersion, "v3", "GitHub's edit is a version of its own, onto Bikeshed's");
  assert.equal(storedAt(w, "beta", "index.md").toString("utf8"), edited);
  assert.deepEqual(storedAt(w, "beta", "img/map.png"), PNG2, "Bikeshed's copy stays");
  assert.deepEqual(stateOf(w, "beta"), ["partial", "shared-file", "docs/beta.md"]);
  assert.deepEqual([w.item("beta").version, w.item("beta").paths], ["v3", { "docs/beta.md": gitSha(edited) }], "the record settles");
  assert.equal(w.commits().length, commits, "nothing goes to GitHub");
  await sendsNothing(w);
});

test("4b-R35: a file .bikeshedignore leaves out changed in Bikeshed and GitHub's page edit in one interval: GitHub's edit comes in onto Bikeshed's version, which keeps the file, and the document reads partial ignored", async () => {
  const w = world();
  const guide = (index, psd) => ({ title: "Guide", files: { "index.md": index, "index.html": "<p>Guide</p>", "img/a.png": "PNG", "art.psd": psd }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  w.publish("guide", "hb", guide("# Guide\n", "PSD"));
  await w.pass();
  w.push({ ".bikeshedignore": "*.psd\n" });
  w.clock += MIN;
  await w.pass();
  w.publish("guide", "hb", guide("# Guide\n", "PSD, changed here"));
  const mine = w.doc("guide").currentVersion;
  w.push({ "docs/guide/index.md": "# Guide, edited on GitHub\n" });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("guide").currentVersion, `v${Number(mine.slice(1)) + 1}`, "GitHub's edit is a version of its own, onto Bikeshed's");
  assert.equal(storedAt(w, "guide", "index.md").toString("utf8"), "# Guide, edited on GitHub\n");
  assert.equal(storedAt(w, "guide", "art.psd").toString("utf8"), "PSD, changed here", "Bikeshed's file stays");
  assert.deepEqual(stateOf(w, "guide"), ["partial", "ignored", "docs/guide"]);
  assert.equal(w.item("guide").version, w.doc("guide").currentVersion, "the record settles");
  assert.equal(w.files()["docs/guide/art.psd"], "PSD", "nothing of it goes to GitHub");
  await sendsNothing(w);
});

test("a newer version that changes the page as well as a copy still keeps GitHub's page edit out: a conflict, changed-on-github", async () => {
  const w = await sharedWorld();
  w.publish("beta", "hb", loosePage("# Beta, edited in Bikeshed\n\n![Map](img/map.png)\n", { "img/map.png": PNG2 }));
  w.push({ "docs/beta.md": "# Beta\n\nEdited on GitHub.\n\n![Map](img/map.png)\n" });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("beta").currentVersion, "v2", "GitHub's edit doesn't come in");
  assert.deepEqual(stateOf(w, "beta"), ["conflict", "changed-on-github", "docs/beta.md"]);
  assert.equal(w.item("beta").version, "v1");
});

test("a draft saved beside a copy change still holds GitHub's page edit", async () => {
  const w = await sharedWorld();
  w.publish("beta", "hb", loosePage(SHARED["docs/beta.md"], { "img/map.png": PNG2 }));
  w.doc("beta").draft = { at, by: "u-ana" };
  w.push({ "docs/beta.md": "# Beta\n\nEdited on GitHub.\n\n![Map](img/map.png)\n" });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("beta").currentVersion, "v2", "GitHub's edit doesn't come in");
  assert.equal(w.item("beta").version, "v1");
  assert.equal(stateOf(w, "beta")[0], "held");
});

// --- What a revise onto a version never sent keeps of Bikeshed's bytes, whatever follows it (ruling 4b-R35) ----------------

/** A pass that hands over before its send, its ingest done: the next pass's send is the first to see what it took. */
const handsOver = (w) => w.pass({ deadlineMs: 0 });

for (const ordering of ["handed over", "paused by the breaker"]) {
  test(`4b-R35, ${ordering}: a copy Bikeshed changed stays Bikeshed's after GitHub's page edit comes in onto it, and GitHub then changing the copy holds the page changed-on-github`, async () => {
    const w = world();
    const others = ordering === "handed over" ? {} : { "docs/d1.md": "# D1\n", "docs/d2.md": "# D2\n", "docs/d3.md": "# D3\n" };
    w.push({ ...SHARED, ...others });
    await w.pass();
    w.publish("beta", "hb", loosePage(SHARED["docs/beta.md"], { "img/map.png": PNG2 }));
    const edited = "# Beta\n\nEdited on GitHub.\n\n![Map](img/map.png)\n";
    w.push({ "docs/beta.md": edited, ...Object.fromEntries(Object.keys(others).map((p) => [p, null])) });
    w.clock += MIN;
    if (ordering === "handed over") await handsOver(w);
    else {
      await w.pass();
      assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason], ["paused", "deletes"]);
    }
    assert.deepEqual([w.doc("beta").currentVersion, w.item("beta").version], ["v3", "v3"], "GitHub's edit came in onto Bikeshed's version, with no send after it");
    assert.ok(Object.values(w.item("beta").gitOf).some((g) => g.gitSha === gitSha(PNG2)), "its record still knows Bikeshed's bytes for the copy");
    w.push({ "docs/img/map.png": PNG3 });
    w.clock += MIN;
    await w.pass();
    // An answer anchors to the folder as GitHub had it when it paused, so one given after GitHub changed it is spent and asked
    // again: whoever manages it answers until the folder syncs.
    for (let i = 0; i < 3 && w.mapping("hb").state === "paused"; i++) {
      assert.equal((await w.op({ op: "putBack", folderId: "hb" })).status, 200);
      await w.drain();
      w.clock += MIN;
      await w.pass();
    }
    assert.equal(w.mapping("hb").state, "connected");
    w.clock += MIN;
    await w.pass();
    assert.equal(w.doc("beta").currentVersion, "v3", "GitHub's change to the copy doesn't come in over Bikeshed's");
    assert.deepEqual(storedAt(w, "beta", "img/map.png"), PNG2);
    assert.equal(storedAt(w, "beta", "index.md").toString("utf8"), edited);
    assert.deepEqual(stateOf(w, "beta"), ["held", "changed-on-github", "docs/beta.md"]);
    assert.deepEqual(w.doc("beta").sync.detail, ["docs/img/map.png"]);
    assert.deepEqual(onGithub(w, "docs/img/map.png"), PNG3, "and nothing on GitHub is overwritten");
  });

  test(`4b-R35, ${ordering}: a file .bikeshedignore leaves out, changed on both sides, stays Bikeshed's once the line goes, and holds the document changed-on-github`, async () => {
    const w = world();
    const guide = (index, psd) => ({ title: "Guide", files: { "index.md": index, "index.html": "<p>Guide</p>", "img/a.png": "PNG", "art.psd": psd }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
    w.publish("guide", "hb", guide("# Guide\n", "PSD"));
    w.publish("d1", "hb", { title: "D1", ...md("# D1\n") });
    w.publish("d2", "hb", { title: "D2", ...md("# D2\n") });
    await w.pass();
    w.push({ ".bikeshedignore": "*.psd\n" });
    w.clock += MIN;
    await w.pass();
    w.publish("guide", "hb", guide("# Guide\n", "PSD, changed here"));
    const mine = Number(w.doc("guide").currentVersion.slice(1));
    w.push({ "docs/guide/art.psd": "PSD, changed on GitHub", "docs/guide/index.md": "# Guide, edited on GitHub\n", ...(ordering === "handed over" ? {} : { "docs/d1.md": null, "docs/d2.md": null }) });
    w.clock += MIN;
    if (ordering === "handed over") await handsOver(w);
    else {
      await w.pass();
      assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason], ["paused", "deletes"]);
    }
    assert.equal(w.doc("guide").currentVersion, `v${mine + 1}`, "GitHub's page edit came in onto Bikeshed's version, with no send after it");
    w.push({ ".bikeshedignore": null });
    w.clock += MIN;
    if (ordering !== "handed over") {
      assert.equal((await w.op({ op: "putBack", folderId: "hb" })).status, 200);
      await w.drain();
    }
    await w.pass();
    w.clock += MIN;
    await w.pass();
    assert.equal(w.doc("guide").currentVersion, `v${mine + 1}`, "GitHub's change to the file doesn't come in over Bikeshed's");
    assert.equal(storedAt(w, "guide", "art.psd").toString("utf8"), "PSD, changed here");
    assert.deepEqual(stateOf(w, "guide"), ["held", "changed-on-github", "docs/guide"]);
    assert.equal(w.files()["docs/guide/art.psd"], "PSD, changed on GitHub", "and nothing on GitHub is overwritten");
  });
}

test("a newer version that changes a sent file other than the page still keeps GitHub's edit to the page and that file out, Bikeshed's bytes kept: a conflict", async () => {
  const w = world();
  const guide = (index, png) => ({ title: "Guide", files: { "index.md": index, "index.html": "<p>Guide</p>", "img/a.png": png }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  w.publish("guide", "hb", guide("# Guide\n", "PNG"));
  await w.pass();
  w.publish("guide", "hb", guide("# Guide\n", "PNG, changed here"));
  w.push({ "docs/guide/index.md": "# Guide, edited on GitHub\n", "docs/guide/img/a.png": "PNG, changed on GitHub" });
  w.clock += MIN;
  await w.pass();
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("guide").currentVersion, "v2", "GitHub's edit doesn't come in");
  assert.equal(storedAt(w, "guide", "img/a.png").toString("utf8"), "PNG, changed here");
  assert.deepEqual(stateOf(w, "guide"), ["conflict", "changed-on-github", "docs/guide"]);
  assert.equal(w.files()["docs/guide/img/a.png"], "PNG, changed on GitHub");
});

test("a newer version that changes a loose page's own page still keeps GitHub's edit to it out, even where .bikeshedignore matches the name its version keeps the page under: a conflict", async () => {
  const w = await sharedWorld();
  w.push({ ".bikeshedignore": "index.md\n" });
  w.clock += MIN;
  await w.pass();
  w.publish("beta", "hb", loosePage("# Beta, edited in Bikeshed\n\n![Map](img/map.png)\n", { "img/map.png": PNG }));
  w.push({ "docs/beta.md": "# Beta\n\nEdited on GitHub.\n\n![Map](img/map.png)\n" });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("beta").currentVersion, "v2", "GitHub's edit doesn't come in over Bikeshed's page");
  assert.deepEqual(stateOf(w, "beta"), ["conflict", "changed-on-github", "docs/beta.md"]);
});

// --- Where GitHub has a held document (ruling 5a-R57) -------------------------------

test("a document changed here whose file GitHub removed whole holds with there [] and links the mapping's folder", async () => {
  const w = world();
  // A document GitHub leaves alone keeps the synced folder on GitHub, which a removal of everything in it would pause.
  w.publish("notes", "hb", { title: "Notes", ...md("# Notes\n") });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("guide", "hb", { title: "Guide", files: { "index.md": "# Guide\n", "index.html": "<p>Guide</p>", "img/a.png": "PNG" }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  await w.pass();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan, changed here\n") });
  w.publish("guide", "hb", { title: "Guide", files: { "index.md": "# Guide, changed here\n", "index.html": "<p>Guide</p>", "img/a.png": "PNG" }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  w.push({ "docs/plan.md": null, "docs/guide/index.md": null, "docs/guide/img/a.png": null });
  w.clock += MIN;
  await w.pass();
  for (const [id, path] of [["plan", "docs/plan.md"], ["guide", "docs/guide"]]) {
    const s = w.doc(id).sync;
    // Nothing of it is left on GitHub to open: the banner goes to the mapping's folder (app/src/workspace/sync.ts syncBanner).
    assert.deepEqual([s.state, s.reason, s.path, s.there], ["held", "changed-on-github", path, []], `${id}: held, and GitHub holds none of it`);
  }
  // The manage view's list says so too.
  assert.deepEqual(w.mapping("hb").attention.map((a) => [a.docId, a.there]), [["guide", []], ["plan", []]]);
});

test("a document changed here that GitHub renamed holds with there naming GitHub's path", async () => {
  // Changed here by a new version: a conflict, whose banner opens GitHub's copy where GitHub has it now (ruling 5a-R44).
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan, changed here\n") });
  w.push({ "docs/plan.md": null, "docs/roadmap.md": "# Plan\n" }, { renames: { "docs/plan.md": "docs/roadmap.md" } });
  w.clock += MIN;
  await w.pass();
  const s = w.doc("plan").sync;
  assert.deepEqual([s.state, s.reason, s.path, s.there], ["conflict", "changed-on-github", "docs/plan.md", ["docs/roadmap.md"]], "a conflict, GitHub's copy where GitHub moved it");
  // Changed here by a move of Bikeshed's: a move on both sides, which waits (ruling R87).
  const m = world();
  m.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await m.pass();
  await m.run(() => moveDocument(ctxOf(m, "ana"), "plan", "guides"));
  m.push({ "docs/plan.md": null, "docs/roadmap.md": "# Plan\n" }, { renames: { "docs/plan.md": "docs/roadmap.md" } });
  m.clock += MIN;
  await m.pass();
  const t = m.doc("plan").sync;
  assert.deepEqual([t.state, t.reason, t.path, t.there], ["held", "changed-on-github", "docs/plan.md", ["docs/roadmap.md"]], "held, naming where GitHub has it now");
  assert.deepEqual(m.mapping("hb").attention, [{ docId: "plan", state: "held", reason: "changed-on-github", path: "docs/plan.md", detail: t.detail, there: ["docs/roadmap.md"], shape: "file" }], "and so does the manage view's list");
});

test("there is deleted when the hold clears", async () => {
  const w = world();
  w.publish("notes", "hb", { title: "Notes", ...md("# Notes\n") });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan, changed here\n") });
  w.push({ "docs/plan.md": null });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(w.doc("plan").sync.there, [], "held, GitHub holding none of it");
  // Put back on GitHub as it was agreed: Bikeshed's newer version goes, and nothing says where GitHub has it any more.
  w.push({ "docs/plan.md": "# Plan\n" });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/plan.md"]);
  assert.equal(w.files()["docs/plan.md"], "# Plan, changed here\n");
  assert.equal(Object.hasOwn(w.doc("plan").sync, "there"), false, "there went with the hold");
  // The removed words' other way out, the Trash: the status is cleared field by field (STATUS_FIELDS), `there` with the rest.
  const t = world();
  t.publish("notes", "hb", { title: "Notes", ...md("# Notes\n") });
  t.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await t.pass();
  t.publish("plan", "hb", { title: "Plan", ...md("# Plan, changed here\n") });
  t.push({ "docs/plan.md": null });
  t.clock += MIN;
  await t.pass();
  assert.deepEqual(t.doc("plan").sync.there, [], "held, GitHub holding none of it");
  await t.run(() => trashDocument(ctxOf(t, "ana"), "plan"));
  t.clock += MIN;
  await t.pass();
  assert.deepEqual(t.doc("plan").sync, { ...IN("hb"), sent: true }, "in the Trash with nothing of it on GitHub: its status goes, there included, and that it was sent stays");
});

test("a synced document's status says its record's shape, and a document with no record has none", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("deck", "hb", { title: "Deck", files: { "index.md": "# Deck\n", "index.html": "<p>Deck</p>", "a.png": "pixels" }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  // A template is a directory whatever it is named: one named notes.md is a folder of that name on GitHub, never a page.
  w.publish("layout", "hb", { title: "Layout", kind: "template", ...md("# Layout\n") });
  w.doc("layout").fileName = "notes.md";
  // Refused before it ever reached GitHub: it has a status, and no record.
  const token = ["gh", "p_", randomBytes(18).toString("hex")].join("");
  w.publish("keys", "hb", { title: "Keys", files: { "index.md": "# Keys\n", "index.html": "<p>Keys</p>", "AGENTS.md": `Deploy with ${token}\n` }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  await w.pass();
  assert.equal(w.files()["docs/notes.md/index.md"], "# Layout\n");
  const shapes = (ids) => ids.map((id) => [id, stateOf(w, id)[0], w.doc(id).sync.shape]);
  assert.deepEqual(shapes(["plan", "deck", "layout"]), [["plan", "synced", "file"], ["deck", "synced", "directory"], ["layout", "synced", "directory"]]);
  assert.deepEqual([stateOf(w, "keys"), w.item("keys")], [["refused", "credential", "docs/keys"], undefined]);
  assert.equal(Object.hasOwn(w.doc("keys").sync, "shape"), false, "no record, so no shape");
  // A status written before shape was carried gains it at the next pass.
  delete w.doc("plan").sync.shape;
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("plan").sync.shape, "file", "the next pass says it");
  // Held, its record kept as it was: the shape that record has.
  w.publish("deck", "hb", { title: "Deck", files: { "index.md": "# Deck, changed here\n", "index.html": "<p>Deck</p>", "a.png": "pixels" }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  w.push({ "docs/deck/index.md": "# Deck, changed on GitHub\n" });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([stateOf(w, "deck")[1], w.doc("deck").sync.shape], ["changed-on-github", "directory"]);
  const entry = w.mapping("hb").attention.find((a) => a.docId === "deck");
  assert.deepEqual([entry.there, entry.shape], [["docs/deck/a.png"], "directory"], "and the manage view's entry carries the shape beside there");
  // In the Trash, its files gone from GitHub: its record goes, and its status with it, shape included.
  await w.run(() => trashDocument(ctxOf(w, "ana"), "plan"));
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(w.doc("plan").sync, { ...IN("hb"), sent: true });
});

test("a status written before there was carried is written again by the next pass, and one whose reason says nothing of GitHub's place loses it", async () => {
  const w = world();
  w.publish("notes", "hb", { title: "Notes", ...md("# Notes\n") });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan, changed here\n") });
  w.push({ "docs/plan.md": null });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(w.doc("plan").sync.there, []);
  // As a pass before this release wrote it: the same hold, saying nothing of where GitHub has it.
  delete w.doc("plan").sync.there;
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(w.doc("plan").sync.there, [], "the next pass says it");
  // A paused folder's hold, written by its own writer, never keeps one a hold before it left (lib/github/send.ts holdPausedWithheld).
  const p = world();
  await publicTravelInGuides(p);
  await p.pass();
  Object.assign(p.mapping("hb"), { state: "paused", reason: "by-owner" });
  p.doc("travel").visibility = "private";
  p.clock += MIN;
  await p.pass();
  assert.deepEqual(stateOf(p, "travel").slice(0, 2), ["held", "folder-paused"]);
  p.doc("travel").sync.there = ["docs/Guides/travel.md"];
  p.clock += MIN;
  await p.pass();
  assert.deepEqual(stateOf(p, "travel").slice(0, 2), ["held", "folder-paused"]);
  assert.equal(Object.hasOwn(p.doc("travel").sync, "there"), false, "folder-paused says nothing of where GitHub has it");
  assert.equal(p.doc("travel").sync.shape, "file", "and says its record's shape, as every status with a record does");
  // Its record keeping GitHub's place for a move it hasn't followed: the paused folder's hold names that place, as any hold does.
  p.item("travel").moved = "docs/Guides/Archive/travel.md";
  p.clock += MIN;
  await p.pass();
  assert.deepEqual([...stateOf(p, "travel").slice(0, 2), p.doc("travel").sync.there], ["held", "folder-paused", ["docs/Guides/Archive/travel.md"]]);
});

test("a loose page whose copy GitHub changed and whose page GitHub removed is held with there [], never naming the copy as where it went", async () => {
  const w = await sharedWorld();
  w.publish("beta", "hb", loosePage(SHARED["docs/beta.md"], { "img/map.png": PNG2 }));
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "beta"), ["partial", "shared-file", "docs/beta.md"]);
  // GitHub removes the page and changes the copy it showed: a loose page is its page, so GitHub holds nothing of it now.
  w.push({ "docs/beta.md": null, "docs/img/map.png": PNG3 });
  w.clock += MIN;
  await w.pass();
  const s = w.doc("beta").sync;
  assert.deepEqual([s.state, s.reason, s.path, s.detail, s.there], ["held", "changed-on-github", "docs/beta.md", ["docs/img/map.png"], []]);
});

test("a loose page whose six copies GitHub changed keeps its own page in there, so it reads as changed, never renamed (ruling 5a-R57)", async () => {
  const w = world();
  const imgs = ["a", "b", "c", "d", "e", "f"].map((x) => `img/${x}.png`);
  const page = (t) => `# ${t}\n\n${imgs.map((p) => `![${p}](${p})`).join("\n")}\n`;
  const bytes = (i, tag = "") => Buffer.concat([PNG, Buffer.from(`${i}${tag}`)]);
  // Alpha writes the six pictures, which sort before docs/report.md; Report shows them, holding copies.
  w.push({ "docs/alpha.md": page("Alpha"), "docs/report.md": page("Report"), ...Object.fromEntries(imgs.map((p, i) => [`docs/${p}`, bytes(i)])) });
  await w.pass();
  assert.equal(Object.keys(w.item("report").shown.copies).length, 6);
  w.publish("report", "hb", loosePage(page("Report"), Object.fromEntries(imgs.map((p, i) => [p, bytes(i, " here")]))));
  w.clock += MIN;
  await w.pass();
  w.push(Object.fromEntries(imgs.map((p, i) => [`docs/${p}`, bytes(i, " on GitHub")])));
  w.clock += MIN;
  await w.pass();
  const s = w.doc("report").sync;
  assert.deepEqual([s.state, s.reason, s.path], ["held", "changed-on-github", "docs/report.md"]);
  // Its page, which decides its words, survives the cut to five: without it, it would read as renamed to docs/img/a.png.
  assert.deepEqual(s.there, ["docs/img/a.png", "docs/img/b.png", "docs/img/c.png", "docs/img/d.png", "docs/report.md"]);
  assert.deepEqual(w.mapping("hb").attention.find((a) => a.docId === "report").there, ["docs/report.md"], "and the manage view's entry names it");
});

test("a status's there keeps the entry that decides its words first and whole, and leaves out any other over 300 characters, never shortening one (ruling 5a-R57)", () => {
  const { thereOf } = require("../lib/lib/github/send.js");
  const cut = (path, there, reason = "changed-on-github") => thereOf({ reason, path, there });
  const long = (dir) => `${dir}/${"x".repeat(320)}.md`;
  // Its own place past the first five: kept, the four before it with it.
  const copies = ["a", "b", "c", "d", "e", "f"].map((x) => `docs/img/${x}.png`);
  assert.deepEqual(cut("docs/report.md", [...copies, "docs/report.md"]), [...copies.slice(0, 4), "docs/report.md"]);
  // A document at a path over 300 characters keeps its own entry whole, so it still reads as changed, and links where GitHub has it.
  const own = long("docs");
  assert.deepEqual(cut(own, [own]), [own]);
  assert.deepEqual(cut(own, ["docs/a.md", own]), ["docs/a.md", own]);
  // Renamed to a path over 300 characters: GitHub's place, whole, never removed.
  const to = long("docs/archive");
  assert.deepEqual(cut("docs/plan.md", [to]), [to]);
  // Any other entry over 300 characters is left out, never shortened to a path GitHub doesn't have.
  assert.deepEqual(cut("docs/guide", ["docs/guide/a.png", long("docs/guide"), "docs/guide/z.png"]), ["docs/guide/a.png", "docs/guide/z.png"]);
  // Removed whole, and a plan that says nothing of where GitHub has it.
  assert.deepEqual(cut("docs/plan.md", []), []);
  assert.equal(cut("docs/plan.md", undefined), undefined);
  // A hold of any reason whose record keeps GitHub's place, which the plan names: kept, as for a reason that says so.
  assert.deepEqual(cut("docs/plan.md", ["docs/archive/plan.md"], "expired"), ["docs/archive/plan.md"]);
});

// --- A folder's README (N4) -------------------------------------------------------------------

/** A folder's README pointer, or "absent" when its record has no `readme` field at all. */
const readmeOf = (w, folderId) => (Object.hasOwn(w.store.get(`folders/${folderId}`), "readme") ? w.store.get(`folders/${folderId}`).readme : "absent");

/** Every write to a folder while `run` runs, by path, a write of the value it already holds included: what a comparison by value misses. */
async function folderWritesOf(w, run) {
  const written = [];
  const set = w.store.set;
  w.store.set = function (key, ...rest) {
    if (typeof key === "string" && /^folders\/[^/]+$/.test(key)) written.push(key);
    return set.call(this, key, ...rest);
  };
  try {
    await run();
  } finally {
    w.store.set = set;
  }
  return written;
}

test("a pass points a synced folder at its README.md", async () => {
  const w = world();
  w.publish("readme", "hb", { title: "README", ...md("# Handbook\n") });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("greadme", "guides", { title: "README", ...md("# Guides\n") });
  w.publish("setup", "guides", { title: "Setup", ...md("# Setup\n") });
  await w.pass();
  assert.deepEqual([w.doc("readme").fileName, w.doc("greadme").fileName], ["README.md", "README.md"]);
  assert.equal(w.files()["docs/README.md"], "# Handbook\n");
  assert.equal(readmeOf(w, "hb"), "readme");
  assert.equal(readmeOf(w, "guides"), "greadme", "each folder its own, never one beneath it");
  for (const id of ["hb", "guides"]) assert.ok(w.store.get(`folders/${id}`).updatedAt.isEqual(at), `${id} reads as updated`);
  assert.equal(readmeOf(w, "plain"), "absent");
  await sendsNothing(w, "a pass that finds the pointers as they are");
  // Not even the same value again: a pointer is written only where it changed.
  w.clock += MIN;
  assert.deepEqual(await folderWritesOf(w, () => w.pass()), [], "a quiet pass writes no folder");
  // One that changed is written once, and only that folder.
  w.doc("greadme").fileName = "guide.md";
  w.clock += MIN;
  assert.deepEqual(await folderWritesOf(w, () => w.pass()), ["folders/guides"]);
  assert.equal(readmeOf(w, "guides"), "absent");
});

test("a pass that loses its lease before the pointers are written writes none", async () => {
  const w = world();
  w.publish("readme", "hb", { title: "README", ...md("# Handbook\n") });
  // The lease goes to another pass just as this one writes the README's status, the step before the pointers.
  const set = w.store.set;
  w.store.set = function (key, value, ...rest) {
    const out = set.call(this, key, value, ...rest);
    if (key === "docs/readme" && value?.sync?.state === "synced") w.store.get(CONN).lease = { holder: "someone-else", run: "r", until: Timestamp.fromMillis(w.clock + 10 * MIN) };
    return out;
  };
  try {
    assert.equal((await w.pass()).outcome, "lost");
  } finally {
    w.store.set = set;
  }
  assert.equal(w.doc("readme").sync.state, "synced", "its status was written under the lease");
  assert.equal(readmeOf(w, "hb"), "absent", "the pointer was not");
});

test("a folder with no README gets no pointer, and its record is not written", async () => {
  const w = world();
  fiveDocs(w);
  await w.pass();
  assert.deepEqual([readmeOf(w, "hb"), readmeOf(w, "guides")], ["absent", "absent"]);
  const before = JSON.stringify([w.store.get("folders/hb"), w.store.get("folders/guides")]);
  w.publish("more", "guides", { title: "More", ...md("# More\n") });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/Guides/more.md"], "# More\n");
  assert.equal(JSON.stringify([w.store.get("folders/hb"), w.store.get("folders/guides")]), before, "a pass that sends writes no folder for its README");
});

test("a README that arrives from GitHub is pointed at in the pass that brings it", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  w.push({ "docs/README.md": "# Handbook, from GitHub\n" });
  w.clock += MIN;
  await w.pass();
  const arrived = [...w.store.entries()].filter(([k, d]) => /^docs\/[^/]+$/.test(k) && d.fileName === "README.md").map(([k]) => k.slice("docs/".length));
  assert.equal(arrived.length, 1, "it came in as one document");
  assert.equal(w.doc(arrived[0]).folderId, "hb");
  assert.equal(readmeOf(w, "hb"), arrived[0]);
});

test("renamed to readme.markdown it is still pointed at; renamed away or trashed, the pointer goes", async () => {
  const w = world();
  w.publish("readme", "hb", { title: "README", ...md("# Handbook\n") });
  await w.pass();
  assert.equal(readmeOf(w, "hb"), "readme");
  const step = async () => {
    w.clock += MIN;
    await w.pass();
  };
  w.doc("readme").fileName = "readme.markdown";
  await step();
  assert.equal(w.files()["docs/readme.markdown"], "# Handbook\n");
  assert.equal(readmeOf(w, "hb"), "readme", "any case, .markdown too");
  w.doc("readme").fileName = "guide.md";
  await step();
  assert.equal(readmeOf(w, "hb"), "absent", "renamed away");
  w.doc("readme").fileName = "README.md";
  await step();
  assert.equal(readmeOf(w, "hb"), "readme", "and back");
  // Moved into the folder beneath: that folder's README now, and no longer this one's.
  Object.assign(w.doc("readme"), { folderId: "guides" });
  await step();
  assert.deepEqual([readmeOf(w, "hb"), readmeOf(w, "guides")], ["absent", "readme"]);
  w.doc("readme").trashed = { at, by: "u-ana", batch: "b1" };
  await step();
  assert.equal(readmeOf(w, "guides"), "absent", "in the Trash");
  for (const id of ["hb", "guides"]) assert.ok(w.store.get(`folders/${id}`).updatedAt.isEqual(at), `${id} reads as updated`);
});

test("two READMEs point at README.md", async () => {
  const w = world();
  // Raced past the name checks: the lower id has the other name.
  w.publish("a-readme", "hb", { title: "A", ...md("# A\n") });
  w.publish("b-readme", "hb", { title: "B", ...md("# B\n") });
  w.doc("a-readme").fileName = "readme.markdown";
  w.doc("b-readme").fileName = "README.md";
  // Both .md, in another case: the lower id.
  w.publish("d-readme", "guides", { title: "D", ...md("# D\n") });
  w.publish("c-readme", "guides", { title: "C", ...md("# C\n") });
  w.doc("d-readme").fileName = "README.md";
  w.doc("c-readme").fileName = "readme.md";
  await w.pass();
  assert.equal(readmeOf(w, "hb"), "b-readme", "README.md wins over README.markdown, whatever the ids");
  assert.equal(readmeOf(w, "guides"), "c-readme", "then the lower id");
});

test("only a live Markdown document at home in the folder is its README: never one listed there by somebody else, a template, or one in the Trash", async () => {
  const w = world();
  // Ben's README, listed in Guides by Dana: it syncs through Guides, named README.md there, but its home is Ben's folder.
  await bens(w, "notes", { title: "README" });
  await file(w, "notes", { folder: "guides", role: "editor" });
  w.publish("gone", "hb", { title: "README", ...md("# Gone\n") });
  w.doc("gone").trashed = { at, by: "u-ana", batch: "b1" };
  // A template is a directory, whatever it is named: one named README.md, raced past the checks, is a folder of that name.
  w.publish("layout", "hb", { title: "Layout", kind: "template", ...md("# Layout\n") });
  w.doc("layout").fileName = "README.md";
  await w.pass();
  assert.equal(w.doc("notes").fileName, "README.md", "named in Guides");
  assert.equal(w.files()["docs/Guides/README.md"], "# README\n");
  assert.equal(readmeOf(w, "guides"), "absent", "a listing is not a README");
  assert.equal(readmeOf(w, "hb"), "absent", "nor is one in the Trash, or a template");
  assert.equal(readmeOf(w, "bens"), "absent", "and its own folder is in no tree");
});

test("a paused mapping's README pointer waits until it resumes", async () => {
  const w = world({ maps: ["hb", "ben"] });
  w.publish("readme", "hb", { title: "README", ...md("# Handbook\n") });
  w.publish("guide", "guides", { title: "Guide", ...md("# Guide\n") });
  await w.pass();
  assert.deepEqual([readmeOf(w, "hb"), readmeOf(w, "guides")], ["readme", "absent"]);
  await w.op({ op: "pause", folderId: "hb" });
  // While Handbook is paused its README goes, and one is named in Guides, as a race past the checks would leave it; Ben's notes still send.
  w.doc("readme").trashed = { at, by: "u-ana", batch: "b1" };
  w.doc("guide").fileName = "README.md";
  w.publish("bn", "ben-notes", { by: "ben", ...md("# bn\n") });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["ben/bn.md"], "# bn\n", "the other mapping was sent and settled");
  assert.deepEqual([readmeOf(w, "hb"), readmeOf(w, "guides")], ["readme", "absent"], "nothing of a paused folder is written");
  await w.op({ op: "resume", folderId: "hb" });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([readmeOf(w, "hb"), readmeOf(w, "guides")], ["absent", "guide"]);
});

test("a folder outside a connected tree never gets one", async () => {
  const w = world();
  // A Markdown document in an unconnected folder, named README.md in a tree it left: kept, and unused (O5).
  w.publish("old", "plain", { title: "Old", ...md("# Old\n") });
  w.doc("old").fileName = "README.md";
  w.publish("readme", "hb", { title: "README", ...md("# Handbook\n") });
  await w.pass();
  assert.deepEqual([readmeOf(w, "hb"), readmeOf(w, "plain")], ["readme", "absent"]);
  // Moved out of the tree: the folder it left loses its pointer, and the one it went to gets none.
  const d = w.doc("readme");
  delete d.sync;
  d.folderId = "plain";
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([readmeOf(w, "hb"), readmeOf(w, "plain")], ["absent", "absent"]);
});

test("a folder that leaves the tree while a pass sends is never given a pointer", async () => {
  const w = world();
  w.publish("greadme", "guides", { title: "README", ...md("# Guides\n") });
  // Guides is moved out of the tree after the pass listed it, before it settles: its marker goes, as membership takes it.
  w.tap({
    before: async (req, path) => {
      if (req.method === "POST" && path.endsWith("/git/commits")) {
        const g = w.store.get("folders/guides");
        delete g.sync;
        g.parentId = null;
      }
    },
  });
  await w.pass();
  assert.equal(w.files()["docs/Guides/README.md"], "# Guides\n", "the pass sent what it listed");
  assert.equal(readmeOf(w, "guides"), "absent");
});

test("disconnecting clears the pointer with the marker, through the op and its walk", async () => {
  const w = world();
  w.publish("readme", "hb", { title: "README", ...md("# Handbook\n") });
  w.publish("greadme", "guides", { title: "README", ...md("# Guides\n") });
  await w.pass();
  assert.deepEqual([readmeOf(w, "hb"), readmeOf(w, "guides")], ["readme", "greadme"]);
  assert.equal((await w.op({ op: "disconnect", folderId: "hb" })).status, 200);
  await w.drain();
  assert.deepEqual([readmeOf(w, "hb"), readmeOf(w, "guides")], ["absent", "absent"]);
  assert.equal(Object.hasOwn(w.store.get("folders/guides"), "sync"), false);
});
