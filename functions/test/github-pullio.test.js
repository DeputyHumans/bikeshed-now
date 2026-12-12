// SPDX-License-Identifier: Apache-2.0
// The pull request calls and the fake GitHub that answers them: branches, pulls, merges, labels, reviewers (SPEC §27).

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { world, useWorldEnv, BASE } = require("./github-world.js");
const { installationApi, GithubError } = require("../lib/lib/github/client.js");
const io = require("../lib/lib/github/pullio.js");

useWorldEnv();

const api = () => installationApi(7, 101);
const newWorld = () => {
  const w = world();
  w.gh.state.repos[7][0].full_name = "ana-gh/notes";
  return w;
};
const lasting = (status) => (e) => e instanceof GithubError && e.status === status && e.permanent;

/** A branch from the base head with one commit of its own, the way Bikeshed makes one. */
async function branched(w, name = "bikeshed/handbook", changes = { "a.md": "mine" }) {
  assert.equal(await io.createBranch(api(), 101, name, BASE), "made");
  w.push(changes, { branch: name, message: "Bikeshed's copy" });
}

test("createBranch makes the branch once, and a name in use is exists, whatever else GitHub refuses is thrown", async () => {
  const w = newWorld();
  assert.equal(await io.createBranch(api(), 101, "bikeshed/handbook", BASE), "made");
  assert.equal(w.gh.state.branches[101]["bikeshed/handbook"].sha, BASE);
  const post = w.asked("POST", "/git/refs")[0];
  assert.deepEqual(post.json, { ref: "refs/heads/bikeshed/handbook", sha: BASE });
  assert.equal(await io.createBranch(api(), 101, "bikeshed/handbook", BASE), "exists");
  await assert.rejects(io.createBranch(api(), 101, "bikeshed/other", "f".repeat(40)), lasting(422), "a commit GitHub does not hold is not 'exists'");
  w.gh.state.fail["/repositories/101/git/refs"] = 502;
  await assert.rejects(io.createBranch(api(), 101, "bikeshed/x", BASE), (e) => e instanceof GithubError && !e.permanent);
});

test("deleteBranch deletes, and a branch already gone, 422 or 404, is gone", async () => {
  const w = newWorld();
  await branched(w);
  assert.equal(await io.deleteBranch(api(), 101, "bikeshed/handbook"), "deleted");
  assert.equal(w.gh.state.branches[101]["bikeshed/handbook"], undefined);
  assert.equal(w.asked("DELETE", "/git/refs/heads/bikeshed/handbook").length, 1);
  assert.equal(await io.deleteBranch(api(), 101, "bikeshed/handbook"), "gone");
  w.gh.state.fail["/repositories/101/git/refs/heads/x"] = 404;
  assert.equal(await io.deleteBranch(api(), 101, "x"), "gone");
  w.gh.state.fail["/repositories/101/git/refs/heads/y"] = 500;
  await assert.rejects(io.deleteBranch(api(), 101, "y"), (e) => e instanceof GithubError && !e.permanent);
  w.gh.state.fail["/repositories/101/git/refs/heads/z"] = 403;
  await assert.rejects(io.deleteBranch(api(), 101, "z"), lasting(403));
});

test("openPull, findOpenPull, listOpenPulls and getPull read a pull request as the sync needs it", async () => {
  const w = newWorld();
  await branched(w);
  const made = await io.openPull(api(), 101, { title: "Bikeshed's copy of a.md", head: "bikeshed/handbook", base: "main", body: "body" });
  assert.deepEqual(made, { number: 1, state: "open", merged: false, headRef: "bikeshed/handbook", headSha: w.gh.state.branches[101]["bikeshed/handbook"].sha, baseRef: "main", url: "https://github.example/ana-gh/notes/pull/1", closedAt: null });
  assert.deepEqual(w.asked("POST", "/pulls")[0].json, { title: "Bikeshed's copy of a.md", head: "bikeshed/handbook", base: "main", body: "body" });
  assert.deepEqual(await io.findOpenPull(api(), 101, "ana-gh", "bikeshed/handbook"), made);
  assert.equal(await io.findOpenPull(api(), 101, "ana-gh", "bikeshed/other"), null);
  assert.equal(await io.findOpenPull(api(), 101, "someone-else", "bikeshed/handbook"), null, "the owner is part of the head");
  assert.deepEqual(await io.listOpenPulls(api(), 101, "main"), [made]);
  assert.deepEqual(await io.listOpenPulls(api(), 101, "dev"), []);
  assert.deepEqual(await io.getPull(api(), 101, 1), made);
  assert.equal(await io.getPull(api(), 101, 99), null, "a number GitHub does not know is none");
  w.gh.state.fail["/repositories/101/pulls/2"] = 500;
  await assert.rejects(io.getPull(api(), 101, 2), (e) => e instanceof GithubError && !e.permanent);
  // One open pull request a head: a second is refused, and the branch's head follows the branch.
  await assert.rejects(io.openPull(api(), 101, { title: "t", head: "bikeshed/handbook", base: "main", body: "" }), lasting(422));
  await assert.rejects(io.openPull(api(), 101, { title: "t", head: "bikeshed/none", base: "main", body: "" }), lasting(422));
  w.push({ "b.md": "more" }, { branch: "bikeshed/handbook" });
  assert.equal((await io.getPull(api(), 101, 1)).headSha, w.gh.state.branches[101]["bikeshed/handbook"].sha);
});

test("readPull reads a pull request as seeing one closed needs it: gone when GitHub has no such number or refuses for good to show it, and a failure for now thrown (decision 6, ruling 6a-R9)", async () => {
  const w = newWorld();
  await branched(w);
  const made = await io.openPull(api(), 101, { title: "t", head: "bikeshed/handbook", base: "main", body: "" });
  assert.deepEqual(await io.readPull(api(), 101, 1), made);
  assert.equal(await io.readPull(api(), 101, 99), "gone", "a number GitHub does not know");
  for (const status of [403, 410, 422]) {
    w.gh.state.fail["/repositories/101/pulls/1"] = status;
    assert.equal(await io.readPull(api(), 101, 1), "gone", `refused for good, ${status}`);
  }
  // A credential GitHub no longer takes says nothing of the pull request: thrown, for the pass's reach to pause the connection.
  w.gh.state.fail["/repositories/101/pulls/1"] = 401;
  await assert.rejects(io.readPull(api(), 101, 1), lasting(401), "a 401 is no pull request gone");
  const transient = (status) => (e) => e instanceof GithubError && !e.permanent && e.status === status;
  for (const status of [500, 502]) {
    w.gh.state.fail["/repositories/101/pulls/1"] = status;
    await assert.rejects(io.readPull(api(), 101, 1), transient(status), `failing for now, ${status}`);
  }
  w.gh.state.fail["/repositories/101/pulls/1"] = { status: 429, headers: { "content-type": "application/json", "retry-after": "60" } };
  await assert.rejects(io.readPull(api(), 101, 1), transient(429), "a wait GitHub asks for");
});

test("a pull request GitHub answers with no number to act on, or a state it never gives, is an answer to retry, never acted on", async () => {
  const good = { number: 4, state: "open", merged: false, head: { ref: "bikeshed/a", sha: "a".repeat(40) }, base: { ref: "main" }, html_url: "u" };
  assert.deepEqual(io.toPull(good), { number: 4, state: "open", merged: false, headRef: "bikeshed/a", headSha: "a".repeat(40), baseRef: "main", url: "u", closedAt: null });
  // When GitHub closed it, as it says it, and nothing for a time that isn't one.
  assert.equal(io.toPull({ ...good, state: "closed", closed_at: "2026-12-07T10:00:00Z" }).closedAt, Date.parse("2026-12-07T10:00:00Z"));
  assert.equal(io.toPull({ ...good, state: "closed", closed_at: "yesterday" }).closedAt, null);
  const transient = (e) => e instanceof GithubError && !e.permanent;
  for (const number of [undefined, 0, -1, 1.5, "4", Number.MAX_SAFE_INTEGER + 2]) assert.throws(() => io.toPull({ ...good, number }), transient, `number ${String(number)}`);
  for (const state of [undefined, "merged", "OPEN", ""]) assert.throws(() => io.toPull({ ...good, state }), transient, `state ${String(state)}`);
  // What the fake answers for one is read through the same check.
  const w = newWorld();
  await branched(w);
  w.gh.state.fail["/repositories/101/pulls/9"] = { status: 200, headers: { "content-type": "application/json" }, body: JSON.stringify({ ...good, number: null }) };
  await assert.rejects(io.getPull(api(), 101, 9), transient);
});

test("readCommit names a commit's tree and its parents, and none for a sha that is no commit", async () => {
  const w = newWorld();
  await branched(w);
  const head = w.gh.state.branches[101]["bikeshed/handbook"];
  const parents = w.gh.state.commits[`101:${head.sha}`].parents;
  assert.equal(parents.length, 1);
  assert.deepEqual(await io.readCommit(api(), 101, head.sha), { sha: head.sha, tree: head.tree, parents });
  assert.equal(await io.readCommit(api(), 101, "9".repeat(40)), null);
});

test("setPullBody says a pull request's body again; a refusal for good is false, and a failure for now is thrown", async () => {
  const w = newWorld();
  await branched(w);
  const { number } = await io.openPull(api(), 101, { title: "t", head: "bikeshed/handbook", base: "main", body: "first" });
  assert.equal(await io.setPullBody(api(), 101, number, "second"), true);
  assert.equal(w.gh.state.pulls[101][0].body, "second");
  w.gh.state.fail[`/repositories/101/pulls/${number}`] = 403;
  assert.equal(await io.setPullBody(api(), 101, number, "third"), false);
  w.gh.state.fail[`/repositories/101/pulls/${number}`] = 502;
  await assert.rejects(io.setPullBody(api(), 101, number, "third"), (e) => e instanceof GithubError && !e.permanent);
  assert.equal(w.gh.state.pulls[101][0].body, "second");
});

test("a pull request GitHub refuses for a head the base already holds: No commits between", async () => {
  newWorld();
  assert.equal(await io.createBranch(api(), 101, "bikeshed/empty", BASE), "made");
  await assert.rejects(io.openPull(api(), 101, { title: "t", head: "bikeshed/empty", base: "main", body: "" }), (e) => lasting(422)(e) && /No commits between main and bikeshed\/empty/.test(e.message));
});

test("listOpenPulls pages through every open pull request", async () => {
  const w = newWorld();
  w.gh.state.perPage = 2;
  for (const n of ["a", "b", "c", "d", "e"]) {
    await io.createBranch(api(), 101, `bikeshed/${n}`, BASE);
    w.push({ [`${n}.md`]: n }, { branch: `bikeshed/${n}` });
    await io.openPull(api(), 101, { title: n, head: `bikeshed/${n}`, base: "main", body: "" });
  }
  assert.deepEqual((await io.listOpenPulls(api(), 101, "main")).map((p) => p.number), [1, 2, 3, 4, 5]);
  assert.ok(w.asked("GET", "/pulls?").length >= 3);
});

test("closePull closes it unmerged, and closing what is gone or closed is nothing", async () => {
  const w = newWorld();
  await branched(w);
  await io.openPull(api(), 101, { title: "t", head: "bikeshed/handbook", base: "main", body: "" });
  await io.closePull(api(), 101, 1);
  assert.deepEqual(await io.getPull(api(), 101, 1), { number: 1, state: "closed", merged: false, headRef: "bikeshed/handbook", headSha: w.gh.state.branches[101]["bikeshed/handbook"].sha, baseRef: "main", url: "https://github.example/ana-gh/notes/pull/1", closedAt: Date.parse(w.gh.state.pulls[101][0].closedAt) });
  assert.deepEqual(w.asked("PATCH", "/pulls/1")[0].json, { state: "closed" });
  assert.deepEqual(await io.listOpenPulls(api(), 101, "main"), []);
  await io.closePull(api(), 101, 1);
  await io.closePull(api(), 101, 42);
  w.gh.state.fail["/repositories/101/pulls/3"] = 403;
  await assert.rejects(io.closePull(api(), 101, 3), lasting(403));
});

test("addLabel, requestReview and commentOn answer true, false for a lasting refusal, and throw a transient one", async () => {
  const w = newWorld();
  await branched(w);
  await io.openPull(api(), 101, { title: "t", head: "bikeshed/handbook", base: "main", body: "" });
  assert.equal(await io.addLabel(api(), 101, 1, "bikeshed"), true);
  assert.deepEqual(w.asked("POST", "/issues/1/labels")[0].json, { labels: ["bikeshed"] });
  assert.deepEqual(w.gh.state.pulls[101][0].labels, ["bikeshed"]);
  assert.equal(await io.commentOn(api(), 101, 1, "Bikeshed closed this"), true);
  assert.deepEqual(w.gh.state.pulls[101][0].comments, ["Bikeshed closed this"]);
  assert.deepEqual(w.asked("POST", "/issues/1/comments")[0].json, { body: "Bikeshed closed this" });
  assert.equal(await io.requestReview(api(), 101, 1, "dana-k"), true);
  assert.deepEqual(w.asked("POST", "/pulls/1/requested_reviewers")[0].json, { reviewers: ["dana-k"] });
  // Not a collaborator: 422. No such pull request: 404.
  w.gh.state.collaborators[101] = ["ana-gh"];
  assert.equal(await io.requestReview(api(), 101, 1, "dana-k"), false);
  assert.equal(await io.requestReview(api(), 101, 1, "ana-gh"), true);
  assert.equal(await io.addLabel(api(), 101, 9, "bikeshed"), false);
  assert.equal(await io.commentOn(api(), 101, 9, "x"), false);
  assert.equal(await io.requestReview(api(), 101, 9, "ana-gh"), false);
  for (const call of [() => io.addLabel(api(), 101, 1, "x"), () => io.commentOn(api(), 101, 1, "x"), () => io.requestReview(api(), 101, 1, "ana-gh")]) {
    w.gh.state.fail["/repositories/101/"] = 503;
    await assert.rejects(call(), (e) => e instanceof GithubError && !e.permanent);
    delete w.gh.state.fail["/repositories/101/"];
  }
  w.gh.state.fail["/repositories/101/issues/1/labels"] = 403;
  assert.equal(await io.addLabel(api(), 101, 1, "x"), false, "a refusal for good is not a failure of the pass");
});

test("deleting an open pull request's head branch closes it unmerged, as GitHub does", async () => {
  const w = newWorld();
  await branched(w);
  await io.openPull(api(), 101, { title: "t", head: "bikeshed/handbook", base: "main", body: "" });
  await io.deleteBranch(api(), 101, "bikeshed/handbook");
  const got = await io.getPull(api(), 101, 1);
  assert.deepEqual([got.state, got.merged], ["closed", false]);
  assert.deepEqual(await io.listOpenPulls(api(), 101, "main"), []);
});

test("gh.mergePull makes the base's new head: merge has two parents, squash and rebase one, and the tree is the three-way result", async () => {
  for (const method of ["merge", "squash", "rebase"]) {
    const w = newWorld();
    // The branch starts at the base with a.md and c.md changed on it; the base then changes b.md and c.md.
    w.push({ "a.md": "a0", "b.md": "b0", "c.md": "c0" });
    const start = w.head().sha;
    await io.createBranch(api(), 101, "bikeshed/x", start);
    w.push({ "a.md": "a-pr", "c.md": "c-pr", "new.md": "n" }, { branch: "bikeshed/x" });
    w.push({ "b.md": "b-base", "c.md": "c-base" });
    await io.openPull(api(), 101, { title: "t", head: "bikeshed/x", base: "main", body: "" });
    const before = w.head().sha;
    const prHead = w.gh.state.branches[101]["bikeshed/x"].sha;
    assert.throws(() => w.gh.mergePull(101, 1, { method }), /c\.md changed on both sides/, "a path both sides changed is refused without a resolution");
    // A resolution only for what conflicts, as GitHub resolves: one changed on one side, held by neither, or named "constructor", is refused.
    for (const extra of [{ "a.md": "a-other" }, { "b.md": "b-other" }, { "z.md": "z" }, { constructor: "x" }]) {
      assert.throws(() => w.gh.mergePull(101, 1, { method, files: { "c.md": "c-resolved", ...extra } }), /in no conflict/, `${Object.keys(extra)[0]} is no conflict`);
    }
    assert.deepEqual((await io.getPull(api(), 101, 1)).state, "open");
    w.gh.mergePull(101, 1, { method, files: { "c.md": "c-resolved" } });
    assert.deepEqual(w.files(), { "README.md": w.files()["README.md"], "a.md": "a-pr", "b.md": "b-base", "c.md": "c-resolved", "new.md": "n" }, method);
    const made = w.commits()[0];
    assert.deepEqual(made.parents, method === "merge" ? [before, prHead] : [before], method);
    const got = await io.getPull(api(), 101, 1);
    assert.deepEqual([got.state, got.merged], ["closed", true]);
    assert.deepEqual(await io.listOpenPulls(api(), 101, "main"), []);
    assert.throws(() => w.gh.mergePull(101, 1, { method }), /not open/);
  }
});

test("gh.mergePull and Update branch follow a rename, as git does: a file one side moved and the other changed lands moved, changed", async () => {
  for (const how of ["merge", "update"]) {
    const w = newWorld();
    w.push({ "a.md": "a0", "keep.md": "k" });
    await io.createBranch(api(), 101, "bikeshed/x", w.head().sha);
    w.push({ "a.md": "a-pr" }, { branch: "bikeshed/x" });
    // Moved on the base, found by its bytes, and declared moved with an edit: either way the change goes where it went.
    w.push({ "a.md": null, "moved/a.md": "a0" });
    await io.openPull(api(), 101, { title: "t", head: "bikeshed/x", base: "main", body: "" });
    if (how === "merge") w.gh.mergePull(101, 1, { method: "squash" });
    else w.updateBranch(1);
    const files = how === "merge" ? w.files() : w.files(w.gh.state.branches[101]["bikeshed/x"].tree);
    assert.deepEqual([files["a.md"], files["moved/a.md"], files["keep.md"]], [undefined, "a-pr", "k"], how);
  }
  const w = newWorld();
  w.push({ "a.md": "a0" });
  await io.createBranch(api(), 101, "bikeshed/x", w.head().sha);
  w.push({ "a.md": "a-pr" }, { branch: "bikeshed/x" });
  w.push({ "a.md": null, "b.md": "a-base" }, { renames: { "a.md": "b.md" } });
  await io.openPull(api(), 101, { title: "t", head: "bikeshed/x", base: "main", body: "" });
  assert.throws(() => w.gh.mergePull(101, 1), /b\.md changed on both sides/, "changed on both sides where it went: a conflict there");
  w.gh.mergePull(101, 1, { files: { "b.md": "b-resolved" } });
  assert.deepEqual([w.files()["a.md"], w.files()["b.md"]], [undefined, "b-resolved"]);
});

test("gh.closePull closes without merging, and a merge needs no resolution when the sides never meet", async () => {
  const w = newWorld();
  await branched(w);
  await io.openPull(api(), 101, { title: "t", head: "bikeshed/handbook", base: "main", body: "" });
  w.gh.closePull(101, 1);
  assert.deepEqual([(await io.getPull(api(), 101, 1)).state, (await io.getPull(api(), 101, 1)).merged], ["closed", false]);
  assert.equal(w.files()["a.md"], undefined, "the base is as it was");
  // PATCH state open reopens an unmerged one; a merged one stays closed.
  await api().patch("/repositories/101/pulls/1", { state: "open" });
  assert.equal((await io.getPull(api(), 101, 1)).state, "open");
  w.gh.mergePull(101, 1, { method: "squash" });
  assert.equal(w.files()["a.md"], "mine");
  await assert.rejects(api().patch("/repositories/101/pulls/1", { state: "open" }), lasting(422));
  assert.equal((await io.getPull(api(), 101, 1)).merged, true);
  // Closing what is already merged un-merges nothing, and its head stays the one it merged.
  const merged = await io.getPull(api(), 101, 1);
  w.push({ "z.md": "z" }, { branch: "bikeshed/handbook" });
  w.gh.closePull(101, 1);
  assert.deepEqual(await io.getPull(api(), 101, 1), merged);
  assert.equal((await io.getPull(api(), 101, 1)).merged, true);
});

test("a pull request retargeted onto another branch says its base, lists under it, and merges into it; GitHub refuses a branch it hasn't, or a closed one", async () => {
  const w = newWorld();
  await branched(w);
  await io.openPull(api(), 101, { title: "t", head: "bikeshed/handbook", base: "main", body: "" });
  w.gh.state.branches[101].release = { ...w.gh.state.branches[101].main };
  await assert.rejects(api().patch("/repositories/101/pulls/1", { base: "nowhere" }), lasting(422));
  assert.equal((await io.getPull(api(), 101, 1)).baseRef, "main", "a refused retarget changes nothing");
  await api().patch("/repositories/101/pulls/1", { base: "release" });
  assert.equal((await io.getPull(api(), 101, 1)).baseRef, "release");
  assert.deepEqual([(await io.listOpenPulls(api(), 101, "main")).length, (await io.listOpenPulls(api(), 101, "release")).map((p) => p.number)], [0, [1]], "listed under its base alone");
  const mainHead = w.head().sha;
  w.gh.mergePull(101, 1, { method: "merge" });
  assert.equal(w.head().sha, mainHead, "the connected branch as it was");
  assert.equal(w.files(w.gh.state.branches[101].release.tree)["a.md"], "mine", "merged into the branch it went to");
  const merged = await io.getPull(api(), 101, 1);
  assert.deepEqual([merged.state, merged.merged, merged.baseRef], ["closed", true, "release"]);
  await assert.rejects(api().patch("/repositories/101/pulls/1", { base: "main" }), lasting(422));
});

test("pullFiles lists a pull request's own changes, its head against where it left the base, paged; none for a number GitHub doesn't have (ruling 5a-R43)", async () => {
  const w = newWorld();
  w.push({ "a.md": "a0", "gone.md": "g" });
  const start = w.head().sha;
  await io.createBranch(api(), 101, "bikeshed/x", start);
  w.push({ "a.md": "a-pr", "new.md": "n", "gone.md": null }, { branch: "bikeshed/x" });
  w.push({ "b.md": "b-base" });
  await io.openPull(api(), 101, { title: "t", head: "bikeshed/x", base: "main", body: "" });
  const want = [{ path: "a.md", status: "modified" }, { path: "gone.md", status: "removed" }, { path: "new.md", status: "added" }];
  assert.deepEqual(await io.pullFiles(api(), 101, 1), { files: want, incomplete: false }, "b.md, the base's own change, is none of it");
  assert.match(w.asked("GET", "/pulls/1/files")[0].path, /per_page=100/);
  w.gh.state.perPage = 1;
  assert.deepEqual(await io.pullFiles(api(), 101, 1), { files: want, incomplete: false }, "every page");
  w.gh.state.perPage = undefined;
  assert.equal(await io.pullFiles(api(), 101, 9), null);
  w.gh.state.fail["/repositories/101/pulls/1/files"] = 502;
  await assert.rejects(io.pullFiles(api(), 101, 1), (e) => e instanceof GithubError && !e.permanent);
});

test("gh.updateBranch merges the base into a pull request's branch with two parents, and the merge base walks both: the pull request's files stay its own, and so does what a merge then takes (ruling 5a-R43)", async () => {
  const w = newWorld();
  w.push({ "a.md": "a0", "c.md": "c0" });
  const start = w.head().sha;
  await io.createBranch(api(), 101, "bikeshed/x", start);
  w.push({ "a.md": "a-pr" }, { branch: "bikeshed/x" });
  w.push({ "b.md": "b-base", "c.md": "c-base" });
  const baseHead = w.head().sha;
  await io.openPull(api(), 101, { title: "t", head: "bikeshed/x", base: "main", body: "" });
  const prHead = w.gh.state.branches[101]["bikeshed/x"].sha;
  const updated = w.updateBranch(1);
  assert.deepEqual(w.gh.state.commits[`101:${updated}`].parents, [prHead, baseHead], "the branch's head first, then the base's");
  assert.deepEqual(w.files(w.gh.state.branches[101]["bikeshed/x"].tree), { "README.md": w.files()["README.md"], "a.md": "a-pr", "b.md": "b-base", "c.md": "c-base" });
  // Where it left the base is now the base's head, its second parent: what the base brought is none of the pull request's.
  assert.deepEqual((await io.pullFiles(api(), 101, 1)).files, [{ path: "a.md", status: "modified" }]);
  // The base moves on and changes c.md again: a merge from the base's head as merge base takes it, never a conflict with c-base.
  w.push({ "c.md": "c-later" });
  w.gh.mergePull(101, 1, { method: "merge" });
  assert.deepEqual([w.files()["a.md"], w.files()["b.md"], w.files()["c.md"]], ["a-pr", "b-base", "c-later"]);
  assert.deepEqual((await io.pullFiles(api(), 101, 1)).files, [{ path: "a.md", status: "modified" }], "merged, its files are still its own diff");
});

test("a second world push on another branch leaves the world's own branch alone", () => {
  const w = newWorld();
  w.gh.state.branches[101].side = { sha: BASE, tree: w.head().tree };
  const main = w.head().sha;
  w.push({ "x.md": "x" }, { branch: "side" });
  assert.equal(w.head().sha, main);
  assert.notEqual(w.gh.state.branches[101].side.sha, BASE);
  assert.equal(w.gh.state.commits[`101:${w.gh.state.branches[101].side.sha}`].parents[0], BASE);
});
