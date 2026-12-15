// SPDX-License-Identifier: Apache-2.0
// The Git Data API through the client and the fake: blobs, trees, commits and a ref that moves only forward (SPEC §27).

const { test, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { fakeGithub } = require("./github-fake.js");
const gh = require("../lib/lib/github/client.js");
const { gitBlobSha } = require("../lib/lib/github/gitsha.js");

const R = "/repos/acme/docs";
let fake;
let api;
beforeEach(() => {
  // SHA-1, whatever BIKESHED_TEST_GIT_FORMAT says: these pin the fake's names to git's own.
  fake = fakeGithub({
    objectFormat: "sha1",
    installations: [{ id: 7, account: { login: "acme" } }],
    repos: { 7: [{ id: 99, full_name: "acme/docs", private: true, default_branch: "main", permissions: { push: true } }] },
    branches: { 99: { main: { sha: "c0", tree: "t0" } } },
    trees: { "99:t0": { tree: [{ path: "a.md", type: "blob", mode: "100644", sha: gitBlobSha(Buffer.from("old a\n"), "sha1") }, { path: "dir/b.md", type: "blob", mode: "100644", sha: gitBlobSha(Buffer.from("old b\n"), "sha1") }] } },
    commits: { "99:c0": { message: "initial", tree: "t0", parents: [] } },
  });
  gh.setTransport(fake.transport);
  api = gh.userApi("ghu_test");
});
const head = async () => (await api.get(`${R}/branches/main`)).commit;
const entry = (over) => ({ mode: "100644", type: "blob", ...over });

async function commit(tree, message = "m") {
  const h = await head();
  const t = await api.post(`${R}/git/trees`, { base_tree: h.commit.tree.sha, tree });
  const c = await api.post(`${R}/git/commits`, { message, tree: t.sha, parents: [h.sha] });
  return { h, t, c };
}

test("a blob is named by git's formula, whichever encoding it comes in", async () => {
  const a = await api.post(`${R}/git/blobs`, { content: "hello\n", encoding: "utf-8" });
  assert.equal(a.sha, "ce013625030ba8dba906f756967f9e9ca394464a");
  const b = await api.post(`${R}/git/blobs`, { content: Buffer.from([0, 1, 2, 0xff, 0, 0xfe]).toString("base64"), encoding: "base64" });
  assert.equal(b.sha, "fa4b76aff4afc799de394af8d2c9a38a935b7341");
  const bad = await api.post(`${R}/git/blobs`, { content: "x", encoding: "latin1" }).catch((e) => e);
  assert.equal(bad.status, 422);
});

test("a round trip: build a tree on the head, commit, move the ref, and read it all back", async () => {
  const { c } = await commit([
    entry({ path: "a.md", content: "new a\n" }),
    entry({ path: "c/d.md", content: "d\n" }),
    entry({ path: "dir/b.md", sha: null }),
  ], "docs: change things");
  const moved = await api.patch(`${R}/git/refs/heads/main`, { sha: c.sha, force: false });
  assert.equal(moved.object.sha, c.sha);
  const h = await head();
  assert.equal(h.sha, c.sha);
  const listing = await api.get(`${R}/git/trees/${h.commit.tree.sha}?recursive=1`);
  const byPath = Object.fromEntries(listing.tree.filter((e) => e.type === "blob").map((e) => [e.path, e.sha]));
  assert.deepEqual(byPath, {
    "a.md": gitBlobSha(Buffer.from("new a\n"), "sha1"),
    "c/d.md": gitBlobSha(Buffer.from("d\n"), "sha1"),
  });
  const log = await api.get(`${R}/commits?sha=main&per_page=30`);
  assert.deepEqual(log.map((x) => x.commit.message), ["docs: change things", "initial"]);
});

test("a tree entry may name a blob made beforehand by its sha", async () => {
  const blob = await api.post(`${R}/git/blobs`, { content: Buffer.from([0, 255]).toString("base64"), encoding: "base64" });
  const { c } = await commit([entry({ path: "x.bin", sha: blob.sha })]);
  await api.patch(`${R}/git/refs/heads/main`, { sha: c.sha, force: false });
  const h = await head();
  const listing = await api.get(`${R}/git/trees/${h.commit.tree.sha}?recursive=1`);
  assert.equal(listing.tree.find((e) => e.path === "x.bin").sha, blob.sha);
  const unknown = await api.post(`${R}/git/trees`, { base_tree: "t0", tree: [entry({ path: "y", sha: "f".repeat(40) })] }).catch((e) => e);
  assert.equal(unknown.status, 422);
});

test("a tree refuses deleting a path that does not exist, and both a sha and content, with 422", async () => {
  const gone = await api.post(`${R}/git/trees`, { base_tree: "t0", tree: [entry({ path: "nope.md", sha: null })] }).catch((e) => e);
  assert.deepEqual([gone.status, gone.permanent], [422, true]);
  const both = await api.post(`${R}/git/trees`, { base_tree: "t0", tree: [entry({ path: "a.md", sha: gitBlobSha(Buffer.from("old a\n"), "sha1"), content: "x" })] }).catch((e) => e);
  assert.equal(both.status, 422);
  const noBase = await api.post(`${R}/git/trees`, { base_tree: "nope", tree: [entry({ path: "a.md", content: "x" })] }).catch((e) => e);
  assert.equal(noBase.status, 422);
});

test("without a base_tree a tree holds only what it names", async () => {
  const t = await api.post(`${R}/git/trees`, { tree: [entry({ path: "only.md", content: "o" })] });
  const { c } = { c: await api.post(`${R}/git/commits`, { message: "m", tree: t.sha, parents: [(await head()).sha] }) };
  await api.patch(`${R}/git/refs/heads/main`, { sha: c.sha, force: false });
  const listing = await api.get(`${R}/git/trees/${t.sha}?recursive=1`);
  assert.deepEqual(listing.tree.map((e) => e.path), ["only.md"]);
});

test("a commit records whether an author or committer was sent", async () => {
  const t = await api.post(`${R}/git/trees`, { base_tree: "t0", tree: [entry({ path: "a.md", content: "z" })] });
  await api.post(`${R}/git/commits`, { message: "plain", tree: t.sha, parents: ["c0"] });
  await api.post(`${R}/git/commits`, { message: "with author", tree: t.sha, parents: ["c0"], author: { name: "n", email: "e@example.com" } });
  const made = Object.values(fake.state.commits).filter((c) => c.message !== "initial");
  assert.deepEqual(made.map((c) => [c.message, c.authorSent, c.committerSent]), [["plain", false, false], ["with author", true, false]]);
});

test("a commit asked for again is another commit, as GitHub dates each, so a pull request opens again after a merge commit took the first", async () => {
  const t = await api.post(`${R}/git/trees`, { base_tree: "t0", tree: [entry({ path: "a.md", content: "z" })] });
  const ask = () => api.post(`${R}/git/commits`, { message: "Bikeshed's copy of a.md", tree: t.sha, parents: ["c0"] });
  const first = await ask();
  await api.post(`${R}/git/refs`, { ref: "refs/heads/bikeshed/a", sha: first.sha });
  const one = await api.post(`${R}/pulls`, { title: "Bikeshed's copy of a.md", head: "bikeshed/a", base: "main", body: "" });
  fake.mergePull(99, one.number, { method: "merge" });
  fake.deleteBranch("99", "bikeshed/a");
  // The same tree on the same parents with the same message: GitHub stamps it another time, so the base doesn't hold it yet.
  const again = await ask();
  assert.notEqual(again.sha, first.sha);
  await api.post(`${R}/git/refs`, { ref: "refs/heads/bikeshed/a", sha: again.sha });
  const two = await api.post(`${R}/pulls`, { title: "Bikeshed's copy of a.md", head: "bikeshed/a", base: "main", body: "" });
  assert.equal(two.number, one.number + 1);
});

test("moving the ref to a commit that does not descend from the head is 422, and the head stays", async () => {
  const first = await commit([entry({ path: "a.md", content: "1" })], "first");
  const sibling = await commit([entry({ path: "a.md", content: "2" })], "sibling");
  await api.patch(`${R}/git/refs/heads/main`, { sha: first.c.sha, force: false });
  const e = await api.patch(`${R}/git/refs/heads/main`, { sha: sibling.c.sha, force: false }).catch((x) => x);
  assert.deepEqual([e.status, e.permanent], [422, true]);
  assert.equal((await head()).sha, first.c.sha);
  const missing = await api.patch(`${R}/git/refs/heads/main`, { sha: "e".repeat(40), force: false }).catch((x) => x);
  assert.equal(missing.status, 422);
  const nobranch = await api.patch(`${R}/git/refs/heads/nope`, { sha: first.c.sha, force: false }).catch((x) => x);
  assert.equal(nobranch.status, 404);
});

test("a protected branch refuses the move with 422 and an arbitrary message, and the head stays", async () => {
  fake.state.protected = { 99: { main: "Changes must be made through a pull request." } };
  const { c } = await commit([entry({ path: "a.md", content: "p" })]);
  const e = await api.patch(`${R}/git/refs/heads/main`, { sha: c.sha, force: false }).catch((x) => x);
  assert.deepEqual([e.status, e.permanent], [422, true]);
  assert.match(e.message, /pull request/);
  assert.equal((await head()).sha, "c0");
  delete fake.state.protected;
  await api.patch(`${R}/git/refs/heads/main`, { sha: c.sha, force: false });
  assert.equal((await head()).sha, c.sha);
});

test("the commit list is newest first, honours per_page, and ends in seeded history", async () => {
  fake.state.history = { 99: { main: ["fix: older", "feat: oldest"] } };
  const one = await commit([entry({ path: "a.md", content: "1" })], "one");
  await api.patch(`${R}/git/refs/heads/main`, { sha: one.c.sha, force: false });
  const two = await commit([entry({ path: "a.md", content: "2" })], "two");
  await api.patch(`${R}/git/refs/heads/main`, { sha: two.c.sha, force: false });
  const all = await api.get(`${R}/commits?sha=main&per_page=30`);
  assert.deepEqual(all.map((x) => x.commit.message), ["two", "one", "initial", "fix: older", "feat: oldest"]);
  const some = await api.get(`${R}/commits?sha=main&per_page=2`);
  assert.deepEqual(some.map((x) => x.commit.message), ["two", "one"]);
  const none = await api.get(`${R}/commits?sha=nope&per_page=2`).catch((x) => x);
  assert.equal(none.status, 404);
});

test("a SHA-256 repository names a blob by git's SHA-256 formula", async () => {
  const fake256 = fakeGithub({
    objectFormat: "sha256",
    installations: [{ id: 7, account: { login: "acme" } }],
    repos: { 7: [{ id: 99, full_name: "acme/docs", private: true, default_branch: "main", permissions: { push: true } }] },
  });
  gh.setTransport(fake256.transport);
  const blob = await gh.userApi("ghu_test").post(`${R}/git/blobs`, { content: "hello\n", encoding: "utf-8" });
  // What `git hash-object` prints in a repository made with --object-format=sha256.
  assert.equal(blob.sha, "2cf8d83d9ee29543b34a87727421fdecb7e3f3a183d337639025de576db9ebb4");
  gh.setTransport(fake.transport);
});

test("the writes are served by repository id as well as by name", async () => {
  const blob = await api.post("/repositories/99/git/blobs", { content: "q", encoding: "utf-8" });
  assert.equal(blob.sha, gitBlobSha(Buffer.from("q"), "sha1"));
  assert.equal(crypto.createHash("sha1").update("blob 1\0q").digest("hex"), blob.sha);
});

test("listings include a tree entry for every directory, and a directory goes with its last file", async () => {
  const dirs = async (recursive) => {
    const h = await head();
    const l = await api.get(`${R}/git/trees/${h.commit.tree.sha}${recursive ? "?recursive=1" : ""}`);
    return l.tree.filter((e) => e.type === "tree").map((e) => [e.path, e.mode]);
  };
  // Seeded: dir/b.md.
  assert.deepEqual(await dirs(true), [["dir", "040000"]]);
  const a = await commit([entry({ path: "c/d.md", content: "d\n" }), entry({ path: "c/e/f.md", content: "f\n" })]);
  await api.patch(`${R}/git/refs/heads/main`, { sha: a.c.sha, force: false });
  assert.deepEqual(await dirs(true), [["c", "040000"], ["c/e", "040000"], ["dir", "040000"]]);
  assert.deepEqual(await dirs(false), [["c", "040000"], ["dir", "040000"]]);
  const flat = await api.get(`${R}/git/trees/${(await head()).commit.tree.sha}`);
  assert.deepEqual(flat.tree.map((e) => e.path), ["a.md", "c", "dir"]);
  const b = await commit([entry({ path: "c/d.md", sha: null }), entry({ path: "c/e/f.md", sha: null })]);
  await api.patch(`${R}/git/refs/heads/main`, { sha: b.c.sha, force: false });
  assert.deepEqual(await dirs(true), [["dir", "040000"]]);
  assert.deepEqual(await dirs(false), [["dir", "040000"]]);
  // A tree built on a listing that holds directories does not carry them as files.
  const c2 = await commit([entry({ path: "g.md", content: "g" })]);
  await api.patch(`${R}/git/refs/heads/main`, { sha: c2.c.sha, force: false });
  assert.deepEqual(await dirs(true), [["dir", "040000"]]);
});

test("a commit several ahead of the head is a fast-forward, and one off a side branch is not", async () => {
  const one = await commit([entry({ path: "a.md", content: "1" })], "one");
  const t2 = await api.post(`${R}/git/trees`, { base_tree: one.t.sha, tree: [entry({ path: "a.md", content: "2" })] });
  const two = await api.post(`${R}/git/commits`, { message: "two", tree: t2.sha, parents: [one.c.sha] });
  const t3 = await api.post(`${R}/git/trees`, { base_tree: t2.sha, tree: [entry({ path: "a.md", content: "3" })] });
  const three = await api.post(`${R}/git/commits`, { message: "three", tree: t3.sha, parents: [two.sha] });
  await api.patch(`${R}/git/refs/heads/main`, { sha: three.sha, force: false });
  assert.equal((await head()).sha, three.sha);
  assert.deepEqual((await api.get(`${R}/commits?sha=main&per_page=10`)).map((x) => x.commit.message), ["three", "two", "one", "initial"]);
  // A commit built on the old head, now behind, is not.
  const stale = await api.patch(`${R}/git/refs/heads/main`, { sha: one.c.sha, force: false }).catch((x) => x);
  assert.equal(stale.status, 422);
});

test("a tree may name only blobs its own repository holds", async () => {
  const other = fakeGithub({
    objectFormat: "sha1",
    installations: [{ id: 7, account: { login: "acme" } }],
    repos: { 7: [{ id: 99, full_name: "acme/docs" }, { id: 100, full_name: "acme/other" }] },
    branches: { 99: { main: { sha: "c0", tree: "t0" } } },
    trees: { "99:t0": { tree: [] }, "100:t1": { tree: [{ path: "x.md", type: "blob", sha: "a".repeat(40) }] } },
    commits: { "99:c0": { message: "i", tree: "t0", parents: [] } },
  });
  gh.setTransport(other.transport);
  const e = await api.post(`${R}/git/trees`, { base_tree: "t0", tree: [entry({ path: "y.md", sha: "a".repeat(40) })] }).catch((x) => x);
  assert.equal(e.status, 422);
  const ok = await api.post("/repos/acme/other/git/trees", { base_tree: "t1", tree: [entry({ path: "y.md", sha: "a".repeat(40) })] });
  assert.ok(ok.sha);
});
